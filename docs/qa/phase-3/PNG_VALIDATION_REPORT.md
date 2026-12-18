# PNG validation report

The artifact test generated 33 PNG files and decoded them with the existing `sharp` dependency. ID card sides use the renderer's 300 DPI output dimensions; certificate and A4 preview PNGs use 140 DPI. Each file's dimensions are recorded in `documents/results.json`. No external resolution interpolation or screenshot fabrication was used.
