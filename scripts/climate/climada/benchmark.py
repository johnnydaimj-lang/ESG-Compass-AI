"""Offline research benchmark. Never writes publication or frontend data.

Run with the isolated CLIMADA 6.2.0 Python: benchmark.py --output <local dir>.
Input data are read from the installed package; no network requests are made here.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
import sys
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    config = {"local_data": {"system": str(output / "system"),
                             "demo": str(output / "demo"),
                             "save_dir": str(output / "results")}}
    (output / "climada.conf").write_text(json.dumps(config), encoding="utf-8")
    os.chdir(output)  # CLIMADA reads configuration before first import.
    for key, folder in [("GDAL_DATA", "gdal"), ("PROJ_DATA", "proj")]:
        local = Path(sys.prefix) / "Library" / "share" / folder
        if local.is_dir():
            os.environ.setdefault(key, str(local))

    import numpy as np
    import pandas as pd
    from scipy import sparse
    from climada.hazard import Hazard, Centroids
    from climada.entity import Exposures, ImpactFuncSet
    from climada.entity.impact_funcs.trop_cyclone import ImpfTropCyclone
    from climada.engine import ImpactCalc
    from climada.util.constants import HAZ_DEMO_H5

    version = importlib.metadata.version("climada")
    if version != "6.2.0":
        raise RuntimeError(f"Expected CLIMADA 6.2.0, found {version}")
    function = ImpfTropCyclone.from_emanuel_usa()
    functions = ImpactFuncSet([function])

    def exposures(hazard, indices, scale=1.0):
        return Exposures(pd.DataFrame({
            "latitude": hazard.centroids.lat[indices],
            "longitude": hazard.centroids.lon[indices],
            "value": np.array([1_000_000.0] * len(indices)) * scale,
            "impf_TC": [function.id] * len(indices),
            "centr_TC": indices,
        }), value_unit="USD")

    def calculate(hazard, indices, scale=1.0):
        hazard.check()
        exp = exposures(hazard, indices, scale)
        exp.check()
        return ImpactCalc(exp, functions, hazard).impact(save_mat=True, assign_centroids=False)

    # Independent hand-sized fixture: formula at the same 5 m/s table nodes.
    toy = Hazard("TC", units="m/s",
                 centroids=Centroids(lat=np.array([25., 26., 27.]), lon=np.array([-80., -81., -82.])),
                 intensity=sparse.csr_matrix([[0., 50., 75.]]),
                 fraction=sparse.csr_matrix([[1., .5, 1.]]),
                 event_id=np.array([1]), event_name=["synthetic unit check"],
                 frequency=np.array([.2]), date=np.array([730120]), orig=np.array([True]))
    wind = np.array([0., 50., 75.])
    ratio = np.maximum(wind - 25.7, 0.) / (74.7 - 25.7)
    expected = 1_000_000. * np.array([1., .5, 1.]) * ratio**3 / (1. + ratio**3)
    actual = calculate(toy, np.arange(3))
    np.testing.assert_allclose(actual.imp_mat.toarray()[0], expected, rtol=1e-10, atol=1e-6)
    np.testing.assert_allclose(actual.aai_agg, expected.sum() * .2, rtol=1e-10, atol=1e-6)
    zero = calculate(toy, np.arange(3), 0.)
    np.testing.assert_allclose(zero.at_event, 0., atol=1e-6)

    hazard = Hazard.from_hdf5(HAZ_DEMO_H5)
    if hazard.haz_type != "TC" or hazard.units != "m/s":
        raise RuntimeError("Unexpected demo hazard type or units")
    # Deliberately select one high-wind centroid, not a representative factory/site.
    maxima = hazard.intensity.max(axis=0).toarray().ravel()
    index = int(np.argmax(maxima))
    if not (24 <= hazard.centroids.lat[index] <= 32 and -88 <= hazard.centroids.lon[index] <= -79):
        raise RuntimeError("Demo centroid outside expected Florida region")
    base = calculate(hazard, np.array([index]))
    repeat = calculate(hazard, np.array([index]))
    doubled = calculate(hazard, np.array([index]), 2.)
    np.testing.assert_allclose(base.at_event, repeat.at_event, rtol=1e-10, atol=1e-6)
    np.testing.assert_allclose(doubled.at_event, 2. * base.at_event, rtol=1e-10, atol=1e-6)
    # Independent table interpolation, fraction and exposure multiplication.
    intensity = hazard.intensity[:, index].toarray().ravel()
    if not np.isfinite(intensity).all() or intensity.min() < 0 or intensity.max() > 120:
        raise RuntimeError("Intensity outside benchmark function table; no extrapolation")
    fraction = hazard.fraction[:, index].toarray().ravel() if hazard.fraction.nnz else np.ones(len(intensity))
    tab_ratio = np.maximum(function.intensity - 25.7, 0.) / 49.
    tab_damage = tab_ratio**3 / (1. + tab_ratio**3)
    independent = np.interp(intensity, function.intensity, tab_damage) * fraction * 1_000_000.
    np.testing.assert_allclose(base.at_event, independent, rtol=1e-10, atol=1e-6)

    result = {
        "schemaVersion": 1, "status": "research_only", "engine": {"name": "CLIMADA", "version": version},
        "scriptSha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "input": {"name": HAZ_DEMO_H5.name, "sha256": hashlib.sha256(HAZ_DEMO_H5.read_bytes()).hexdigest(),
                  "description": "Packaged historical Florida IBTrACS demo, 1990-2004; not future scenario data",
                  "hazard": hazard.haz_type, "unit": hazard.units, "events": len(hazard.event_id),
                  "centroids": len(hazard.centroids.lat)},
        "exposure": {"virtual": True, "value": 1_000_000, "unit": "USD", "centroidIndex": index,
                     "latitude": float(hazard.centroids.lat[index]), "longitude": float(hazard.centroids.lon[index]),
                     "selection": "maximum wind in demo; deliberately selected, not representative"},
        "impactFunction": {"name": "Emanuel USA", "vThreshold": 25.7, "vHalf": 74.7,
                           "intensityStep": 5, "maximumIntensity": 120, "unit": "m/s",
                           "scope": "US hurricane damage research benchmark; no specific factory calibration"},
        "verification": {"tolerance": {"relative": 1e-10, "absoluteUSD": 1e-6},
                         "syntheticFormulaAndFrequency": True, "zeroExposure": True,
                         "historicalFormula": True, "repeat": True, "doubleExposure": True},
        "conditionalDemoImpact": {"maximumEventUSD": float(base.at_event.max()),
                                  "nonzeroEvents": int(np.count_nonzero(base.at_event))},
        "annualExpectedLoss": None,
        "limits": ["No return-period or future-scenario claim; demo frequencies not independently established",
                   "Data-specific reuse license not cleared; no input data redistribution or frontend publication",
                   "No business interruption, adaptation benefit, accounting or external disclosure conclusion",
                   "Independent scientific applicability review remains pending"],
    }
    (output / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"status": result["status"], "verification": result["verification"],
                      "result": str(output / "result.json")}, ensure_ascii=True))


if __name__ == "__main__":
    main()
