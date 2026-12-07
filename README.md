# CompositeRepair

CompositeRepair is a static web app for studying tensile load transfer through a symmetric, double-sided bonded repair. It models one of the two identical overlaps where two external composite patches bridge a parent laminate butt joint.

## Run locally

From this folder, start a local web server with Python 3.

```sh
python -m http.server 8000
```

Open http://localhost:8000. On Windows, use `py -m http.server 8000` if the Python launcher is installed. The app uses browser modules, which require an HTTP server.

## Deploy on GitHub Pages

1. Create a GitHub repository and upload the contents of this folder to its root so that `index.html` sits at the top level.
2. In **Settings → Pages**, select **Deploy from a branch**, then choose **main** and **/(root)** and save.
3. Open the URL shown in **Settings → Pages**. The same files work on any static web host. No build step, server-side code, or secrets are required.

## Worked example

Choose **Load example**. The 15 kN case should produce these results.

| Quantity | Expected result |
| --- | --- |
| Peak adhesive shear | 15.136 MPa at the patch end |
| Average adhesive shear per bondline | 2.308 MPa |
| Transfer length | 5.550 mm |
| Nominal peak parent and patch tensile stresses | 100 MPa each |
| Adhesive stress divided by threshold | 0.841 |

Try changing the tensile load to 30 kN and click **Calculate**. The peak adhesive shear should rise to about 30.272 MPa, exceeding the illustrative 18 MPa threshold. Download the CSV to inspect the inputs, stress checks and 241 sampled positions.

## Model

Calculations use N, mm and MPa internally. Let x run from the butt line (0) to the patch end (L). The applied load is P, the bond width is b, and Np is the axial force carried by the two patches together. The parent carries P − Np. The parent axial rigidity is Ks = Es b ts, and the combined patch rigidity is Kp = 2 Ep b tp. The adhesive shear stiffness per unit area is k = Ga / ta.

The model assumes axial equilibrium, linear-elastic adherends and uniform through-thickness adhesive shear. With these assumptions,

```text
β² = 2 b k (1/Ks + 1/Kp)
Neq = P Kp / (Ks + Kp)
Np'' = β² (Np − Neq)
Np(0) = P, Np(L) = 0
τ(x) = −Np'(x) / (2 b)
```

The solver uses the exact solution of this boundary-value problem. Bond shear is a positive sum of hyperbolic cosine terms and is convex, so the peak occurs at an overlap endpoint. Parent and patch stress checks use gross-section tensile stresses. The plotted curve is sampled, so very short transfer lengths can appear steep between points.

The example uses illustrative material inputs. Effective axial properties represent the laminates without resolving individual plies. The model covers small-strain axial tension and elastic adhesive shear. It omits peel, bending, damage growth, delamination, fatigue, and environmental effects. The entered stress thresholds are screening inputs. Service decisions require an applicable engineering procedure and physical validation.

Background reference: L. J. Hart-Smith, *Adhesive-bonded double-lap joints*, NASA CR-112235, 1973. See the elastic double-lap load-transfer equations. [Read the report (PDF)](https://www.cs.odu.edu/~mln/ltrs-pdfs/NASA-73-cr112235.pdf).

## Automated tests

With Node.js 20 or newer, run `npm test`. The test suite uses only built-in Node modules. It checks boundary forces, integrated shear equilibrium, an equal-rigidity analytical case, load scaling, numerical stability, input validation and CSV format.
