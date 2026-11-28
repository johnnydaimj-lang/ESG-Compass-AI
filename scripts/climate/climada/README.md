# Independent CLIMADA benchmark

Windows research environment, separate from the web application. `environment.yml`
is the recipe; `conda-win-64.lock.txt` pins the 259 packages actually solved and
installed on 2026-11-28, with upstream package URLs and MD5 identifiers. Use a trusted
conda/mamba installation and an ASCII environment path; the first Windows attempt
using a Unicode cache path did not resolve packages correctly.

```powershell
micromamba create -p C:\Temp\esg-climada --file scripts/climate/climada/conda-win-64.lock.txt
powershell -NoProfile -File scripts/climate/climada/run-benchmark.ps1 -EnvironmentPath C:\Temp\esg-climada
```

The benchmark uses the installed CLIMADA 6.2.0 historical Florida demo and does not
fetch data. CLIMADA copies bundled supporting data into the configured local output
directory at first import. The script records its own SHA256 and the HDF5 input
SHA256. It tests a hand-sized synthetic formula/frequency fixture, zero exposure,
an independently interpolated historical impact, repeatability and doubled assets.
Tolerance is relative 1e-10 / absolute USD 1e-6. The zero-exposure warning is expected.

The selected virtual USD 1m point deliberately maximizes demo wind; it is not a
representative factory. Emanuel's USA hurricane function does not establish an
individual facility's vulnerability. Historical demo frequencies are not an
independently verified future probability model; annual expected loss stays null.
No business interruption, adaptation benefit, accounting result or IPCC/NGFS/IEA
mapping is inferred. Data-specific reuse permission and scientific applicability
review remain pending. Input binaries and results stay local and are not served by
the product. Engine license: GPL-3.0; this alone does not establish every data license.
