# Research methodology
See registry.json for sourced claims and limitations; docs/TRACK-DATA.md
for detailed GIS license/accuracy; docs/PHYSICS.md for solver literature.
Offline tools available: Python 3.12, NumPy 2.3.5, SciPy 1.17.0, pandas 2.2.3,
scikit-learn 1.8.0, Joblib 1.5.3, PyArrow 25.0.1, Matplotlib 3.10.8.
No calibration dataset has been acquired, so regression fitting is not
represented as performed. pip check passed; no Python vulnerability audit.
Awesome Public Datasets is a discovery index, not a data license. Prefer
official APIs and openly licensed sources. Scrapling not needed for imported
GIS documents. Playwright used instead of Agent Browser. SpannerCG not installed
because its security/deployment implications require further review; local
module separation and import inspection suffice here. No paid cloud service.
