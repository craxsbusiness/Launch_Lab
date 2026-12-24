# Launch Lab — Can you land it?

**Launch Lab** is a browser-based physics explorable about projectile motion. Change the launch angle, initial speed, planet, probe mass and air resistance, then launch a virtual probe and try to land inside the target zone.

It is designed as a small game: predict the path, launch, check the landing, change one variable and try again. The experiments help explain why gravity, angle, speed and drag affect a projectile's trajectory.

## What you can explore

- **Flight Lab:** Adjust five controls and see the predicted trajectory update immediately.
- **Four worlds:** Compare Earth, the Moon, Mars and Jupiter using different gravitational accelerations.
- **Landing Mission:** Generate a target zone, launch the probe and track attempts, successful landings and best accuracy.
- **Three guided experiments:** Compare gravity on different worlds, test the mass myth in a vacuum, and explore air resistance.
- **Live physics:** See range, flight time, peak height, landing speed and the ideal maximum range.
- **Glossary:** Quick explanations of the physics terms used in the simulator.

## Run it locally

There is no build step, package installation or external dependency.

1. Download or clone this repository.
2. Open `index.html` in a modern browser.
3. For a local web server, run:

   ```bash
   python -m http.server 8000
   ```

4. Visit `http://localhost:8000`.

## File structure

```text
launch-lab/
├── index.html   # Page structure and learning content
├── style.css    # Layout, responsive design and visual styling
├── script.js    # Physics model, Canvas drawing, controls and mission logic
└── README.md    # Project overview and instructions
```

## Physics model

The no-drag range formula shown in the explorable is:

```text
R = v² sin(2θ) / g
```

The interactive simulation numerically integrates the probe's motion in two dimensions. Gravity acts downward, while the adjustable air-resistance control adds a simplified quadratic-drag term. The probe mass changes how strongly that drag affects its acceleration.

The model is intentionally educational rather than a full engineering simulator. It ignores wind, lift, spin, changing altitude and the curvature of a planet. It assumes a level launch and landing surface.

## Built with

- HTML
- CSS
- Vanilla JavaScript
- HTML Canvas

Made as an interactive learning project for the [Hack Club Explorables Challenge](https://explorables.hackclub.com/).
