"""Narrow project safety checks. Not a full dependency or secret audit."""
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFESTS = {
    "package.json", "package-lock.json", "pnpm-lock.yaml", "yarn.lock",
    "bun.lock", "bun.lockb", "pyproject.toml", "requirements.txt",
    "Pipfile", "Pipfile.lock", "poetry.lock", "uv.lock", "Cargo.toml",
    "Cargo.lock", "go.mod", "go.sum", "Gemfile", "Gemfile.lock",
    "pom.xml", "build.gradle", "build.gradle.kts", "composer.json",
    "composer.lock", "Package.swift", "Package.resolved", "packages.config",
    "pubspec.yaml", "pubspec.lock", "Dockerfile"
}
SECRET_PATTERNS = (
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{40,}\b"),
    re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
)
ACTION = re.compile(r"^\s*(?:-\s*)?uses:\s*['\"]?([^\s'\"]+)", re.MULTILINE)
SHA = re.compile(r"^[0-9a-f]{40}$")


def check_file(path, content):
    errors = []
    name = path.name
    if ((name == ".env" or name.startswith(".env.")) and name != ".env.example"
            or path.suffix.lower() in {".key", ".pem", ".p12", ".pfx"}
            or any(part in {"secrets", "private"} for part in path.parts[:-1])):
        errors.append(f"{path}: confidential filename prohibited")
    if (path not in {Path("package.json"), Path("package-lock.json")} and (name in MANIFESTS or re.fullmatch(r"requirements.*\.txt", name)
            or path.suffix in {".csproj", ".fsproj", ".sln"})):
        errors.append(f"{path}: new dependency/build manifest; configure locked ecosystem audit first")
    if content is not None:
        for pattern in SECRET_PATTERNS:
            if pattern.search(content):
                errors.append(f"{path}: possible credential (value omitted)")
                break
        if path.parts[:2] == (".github", "workflows") and path.suffix in {".yaml", ".yml"}:
            for ref in ACTION.findall(content):
                if ref.startswith("./"):
                    continue
                if "@" not in ref or not SHA.fullmatch(ref.rsplit("@", 1)[1]):
                    errors.append(f"{path}: external action must be pinned by full commit SHA")
    return errors


def main():
    try:
        raw = subprocess.check_output(
            ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
            cwd=ROOT
        )
    except (OSError, subprocess.CalledProcessError):
        print("Cannot list repository files; run from a Git checkout.")
        return 1
    errors = []
    scanned = 0
    skipped = 0
    for name in sorted(set(raw.decode("utf-8", errors="surrogateescape").split("\0")) - {""}):
        relative = Path(name)
        path = ROOT / relative
        if path.is_symlink():
            errors.append(f"{relative}: symlink requires manual review")
            continue
        if not path.is_file():
            continue
        content = None
        try:
            if path.stat().st_size <= 2_000_000:
                content = path.read_text(encoding="utf-8")
        except UnicodeError:
            pass
        except OSError:
            errors.append(f"{relative}: unable to inspect")
            continue
        if content is None:
            skipped += 1
        else:
            scanned += 1
        errors.extend(check_file(relative, content))
    if errors:
        print("\n".join(errors))
        return 1
    print(f"Baseline checks passed: {scanned} text files scanned; {skipped} binary/large files skipped.")
    print("No full vulnerability scan has been performed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
