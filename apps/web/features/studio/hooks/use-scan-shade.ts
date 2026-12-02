import { useContext, useMemo } from 'react';
import { litUnderScan, ScanShadeContext, shadeUnderScan } from '../components/scan-shade';

/**
 * What a material of the drawn roofs takes to stand under the height map's shade (`T-M05-002`,
 * part g, I4): `lit` for one the sun lights — a wall, a dressed top — and `shade` for the
 * shade-only layer over a top that wears the photo. `null` outside a scene that shows the shade.
 */
export function useScanShade() {
  const values = useContext(ScanShadeContext);
  return useMemo(
    () =>
      values === null
        ? null
        : {
            lit: {
              onBeforeCompile: litUnderScan(values),
              customProgramCacheKey: () => 'scan-shade:lit',
            },
            shade: {
              onBeforeCompile: shadeUnderScan(values),
              customProgramCacheKey: () => 'scan-shade:own',
            },
          },
    [values],
  );
}
