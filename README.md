# WebGL Wallis Surface Renderer

## Start

```bash

npm start
# or
python3 -m http.server 8000
```

Open `http://localhost:8000` in your browser.

## Surface Equation

- **x(u, v) = v cos(u)**
- **y(u, v) = v sin(u)**
- **z(u, v) = c sqrt(a^2 - b^2 cos^2(u))**

Where u ∈ [0, Math.PI] and v ∈ [-1, 1]
