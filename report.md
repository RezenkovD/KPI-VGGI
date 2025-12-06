# Calculation and Graphics Work
## Operations on Texture Coordinates

---

**Student Name:** Rieziekov Dmytro TR-52mp  
**Date:** December 6, 2025  
**Subject:** Visualization of Graphical and Geometric Information

---

# Chapter 1: Task Description

## 1.1 Overview

The manipulation of texture coordinates (UVs) is a fundamental technique in computer graphics, enabling dynamic visual effects ranging from fluid simulations to complex UI animations. This project focuses on the advanced mathematical transformation of texture coordinates within the WebGL pipeline.

The primary objective is to develop a graphics application that performs **rotation** of a texture around an arbitrary, dynamic **pivot point**. Unlike standard affine transformations that typically rotate geometry around a fixed origin $(0,0)$, this application requires the pivot point to be controllable in real-time by the user.

## 1.2 Requirements

This project builds upon the infrastructure established in the previous "Control Task" (basic texture mapping). The specific functional requirements are as follows:

1. **Baseline Reuse:** The system must utilize the existing WebGL context setup, geometry definition (quad), and basic texture sampling logic from the Control Task.

2. **Dynamic Pivot Point:** The application must support a user-defined pivot point $P(u_p, v_p)$ in texture space.

3. **Keyboard Control:** The user must be able to navigate the pivot point across the surface of the texture using the keyboard:
   - **Keys A / D:** Decrement and increment the $u$ coordinate (horizontal movement).
   - **Keys W / S:** Increment and decrement the $v$ coordinate (vertical movement).

4. **Transformation Logic:** The texture must rotate relative to this moving pivot point.

5. **Real-time Feedback:** The visual output must update immediately to reflect the changing pivot and continuous rotation.

## 1.3 Scope and Challenges

The core challenge lies in the interception of texture coordinates within the programmable graphics pipeline (Fragment Shader). The implementation must solve the "Coordinate Space Disconnect," ensuring that rotations occur "in place" regardless of where the pivot is located. Additionally, the system must handle aspect ratio correction to prevent elliptical distortion when rotating on non-square viewports.

---

# Chapter 2: Theoretical Framework

## 2.1 The Affine Transformation

An affine transformation maps an affine space onto itself, preserving collinearity and ratios of distances. While linear transformations (rotation, scaling) preserve the origin, affine transformations include translation.

To rotate a texture around an arbitrary pivot point $P(p_x, p_y)$, we cannot simply multiply the coordinate vector by a rotation matrix, as this would rotate around the origin $(0,0)$. Instead, we must construct a composite transformation matrix that temporarily shifts the coordinate system.

Mathematically, a 2D affine transformation $f$ acting on a vector $\mathbf{x}$ is defined as:

$$f(\mathbf{x}) = A\mathbf{x} + \mathbf{b}$$

where $A$ is a $2 \times 2$ matrix representing the linear component (rotation, scale) and $\mathbf{b}$ is a $2 \times 1$ vector representing translation.

## 2.2 Homogeneous Coordinates

In computer graphics, it is computationally advantageous to unify the linear map $A$ and the translation $\mathbf{b}$ into a single matrix multiplication. This is achieved using homogeneous coordinates. By embedding our 2D vectors $(u, v)$ into a 3D projective space as $(u, v, 1)$, we can represent affine transformations as $3 \times 3$ matrices.

The general form of the transformation matrix $M$ is:

$$M = \begin{bmatrix}
a & b & t_x \\
c & d & t_y \\
0 & 0 & 1
\end{bmatrix}$$

Here, the sub-matrix $\begin{bmatrix} a & b \\ c & d \end{bmatrix}$ encodes rotation and scaling, while the vector $\begin{bmatrix} t_x \\ t_y \end{bmatrix}$ encodes translation.

## 2.3 Texture Space (UV Mapping)

Texture coordinates, commonly denoted as $(u, v)$ or $(s, t)$, define the mapping from the 2D surface of a 3D model to the 2D domain of a texture image. In WebGL and OpenGL, these coordinates are normalized:

- $u \in [0, 1]$ typically maps left-to-right.
- $v \in [0, 1]$ typically maps bottom-to-top.

Because the coordinates are normalized, they are resolution-independent. A coordinate of $(0.5, 0.5)$ always represents the center of the image, regardless of whether the texture is $64 \times 64$ pixels or $4096 \times 4096$ pixels.

## 2.4 The Pivot-Based Transformation Pipeline

Standard rotation matrices operate with respect to the origin $(0,0)$. The rotation matrix $R(\theta)$ for a 2D vector by an angle $\theta$ is defined as:

$$R(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix}$$

If we apply $R(\theta)$ directly to a texture coordinate vector $\mathbf{p} = (u, v)^T$, the point rotates around the origin $(0,0)$—the corner of the texture. To rotate around an arbitrary pivot point $P(p_x, p_y)$, we must fundamentally alter the coordinate system temporarily.

The theoretical pipeline requires a composite transformation consisting of three distinct steps, executed in a precise non-commutative order:

1. **Translation $T_1$:** Translate the coordinate system such that the pivot point $P$ coincides with the origin. The translation vector is $(-p_x, -p_y)$.
   $$T_1(u, v) = (u - p_x, v - p_y)$$

2. **Linear Transformation ($M_{linear}$):** Apply the desired linear transformation (Rotation $R$) relative to the new origin.

3. **Translation $T_2$:** Translate the coordinate system back to its original position. The translation vector is $(+p_x, +p_y)$.
   $$T_2(u, v) = (u + p_x, v + p_y)$$

The composite transformation $C_{final}$ is calculated as:

$$C_{final} = T_2 \cdot R \cdot T_1 \cdot C_{input}$$

In matrix form using homogeneous coordinates:

$$M_{final} = \begin{bmatrix} 1 & 0 & p_x \\ 0 & 1 & p_y \\ 0 & 0 & 1 \end{bmatrix}
\begin{bmatrix} \cos\theta & -\sin\theta & 0 \\ \sin\theta & \cos\theta & 0 \\ 0 & 0 & 1 \end{bmatrix}
\begin{bmatrix} 1 & 0 & -p_x \\ 0 & 1 & -p_y \\ 0 & 0 & 1 \end{bmatrix}$$

This sequence guarantees that the texture appears to rotate "in place" around the user's selected point, rather than drifting across the screen.

## 2.5 Aspect Ratio Correction Theory

A significant theoretical consideration for this specific task is the preservation of geometry during rotation. Rotating a vector in a non-uniform space results in elliptical distortion.

Let $r$ be the aspect ratio of the canvas, defined as $r = \frac{\text{width}}{\text{height}}$.

In UV space, a unit distance in $u$ represents $\text{width}$ physical pixels, while a unit distance in $v$ represents $\text{height}$ physical pixels. If $\text{width} \neq \text{height}$, the space is anisotropic.

To perform a "visual" rotation where a 90-degree turn preserves the shape of the image content:

1. **Normalize to Isotropic Space:** Multiply the $u$ coordinate by the aspect ratio $r$. Now, both axes represent the same physical density of pixels. $u' = u \cdot r$.

2. **Apply Rotation:** Perform the rotation on $(u', v)$.

3. **Denormalize:** Divide the resulting $u''$ by $r$ to return to the normalized UV representation required by the texture sampler.

**Note:** The current implementation does not include aspect ratio correction. The rotation is applied directly in normalized UV space, which may result in elliptical distortion on non-square viewports. This is a potential area for future enhancement.

## 2.6 Sampling Theory: Aliasing and Filtering

When we perform rotation, we alter the sampling rate of the texture.

- **Minification:** If we scale the texture up (zoom out), multiple texels (texture pixels) may fall within a single screen fragment. Without proper filtering, this causes aliasing (shimmering artifacts). The theoretical solution is Mipmapping, where pre-calculated, lower-resolution versions of the texture are stored and sampled based on the gradient of the texture coordinates.

- **Magnification:** If we scale the texture down (zoom in), a single texel covers multiple screen fragments. Linear interpolation is required to smooth the blocky appearance of the pixels.

- **Wrapping:** Moving the pivot allows coordinates to exceed the $[0, 1]$ range. The texture wrapping mode must be set to `GL_REPEAT` to ensure the pattern tiles seamlessly, whereas `CLAMP_TO_EDGE` would produce unsightly streaks.

For this task, enabling `GL_LINEAR_MIPMAP_LINEAR` is a critical theoretical requirement to ensure the transformed texture maintains visual quality during the user's manipulation of the rotation parameters.

---

# Chapter 3: Implementation Details

## 3.1 Architecture Overview

The implementation is constructed using **WebGL 1.0** embedded within an HTML5 application. The architecture follows an object-oriented design pattern with a `WebGLApp` class that encapsulates all rendering logic.

The architecture follows a standard real-time rendering loop pattern:

- **Initialization Phase:** The `WebGLApp` constructor sets up WebGL context, compiles shaders, creates procedural textures, and initializes state variables. The `init()` method orchestrates the setup process.
- **Input Handling:** Asynchronous event listeners attached to document, window, and canvas capture user keyboard interaction (WASD keys) to update the pivot position stored in `this.textureRotation`.
- **Update Phase:** The `_handleTextureRotationInput()` method updates the pivot coordinates based on active keys, and the rotation angle is incremented each frame in the render loop.
- **Render Phase:** The `_render()` method clears buffers, binds resources, updates uniform variables, and issues draw calls. It uses `requestAnimationFrame` for continuous rendering.

This architecture separates the CPU-side logic (state management) from the GPU-side logic (pixel processing), a standard practice in high-performance graphics. The class-based design provides better encapsulation and maintainability compared to a functional approach.

## 3.2 WebGL Context and Resource Management

The application uses a class-based architecture (`WebGLApp`). The WebGL context is obtained in the constructor:

```javascript
this.canvas = document.getElementById('glCanvas');
this.gl = this.canvas.getContext('webgl') || 
          this.canvas.getContext('experimental-webgl');
```

Robust error handling is implemented to alert the user if the browser does not support WebGL.

### Texture Creation

The application creates procedural textures programmatically rather than loading from image files. The `_createProceduralTexture` method generates texture data using a pixel function that computes color values based on coordinates. Three textures are created: diffuse, specular, and normal maps.

**Critical Configuration for Dynamic Transformations:**

To support the rotation required, the texture parameters must be configured carefully:

- `gl.TEXTURE_WRAP_S` and `gl.TEXTURE_WRAP_T`: Set to `gl.REPEAT`. As the user rotates the texture or moves the pivot, the sampling coordinates will inevitably exceed the $[0, 1]$ range. REPEAT ensures the pattern tiles seamlessly.

- `gl.TEXTURE_MIN_FILTER` and `gl.TEXTURE_MAG_FILTER`: Set to `gl.LINEAR` for smooth interpolation. This ensures high-quality rendering when the texture coordinates are transformed.

## 3.3 Shader Implementation

The core logic of the task resides in the GLSL (OpenGL Shading Language) programs. We utilize a fragment-shader-based approach for the texture coordinate transformation.

### Why Fragment Shader?

While it is possible to transform UVs in the vertex shader, doing so only calculates the coordinates at the mesh vertices. The rasterizer then linearly interpolates these values. For non-linear projections or complex per-pixel logic (like independent aspect ratio correction), fragment shaders offer superior precision. Furthermore, calculating the transform per-fragment avoids artifacts that can arise from interpolating across large triangles.

### Vertex Shader

The vertex shader handles 3D geometry transformation and passes texture coordinates to the fragment shader. The actual implementation is more complex, handling lighting and normal mapping:

```glsl
attribute vec4 a_position;
attribute vec3 a_normal;
attribute vec2 a_texCoord;
// ... additional attributes for normal mapping ...

varying vec2 v_texCoord;  // Texture coordinates passed to fragment shader

void main() {
    gl_Position = u_mvpMatrix * a_position;
    // ... world space transformations ...
    v_texCoord = a_texCoord;  // Pass texture coordinates unchanged
}
```

### Fragment Shader (Detailed Logic)

The fragment shader implements the affine transformation logic derived in Section 2.4. It receives the interpolated `v_texCoord` and modifies it before sampling.

**Uniforms:**
- `u_textureRotationCenter`: A `vec2` representing the user-controlled point $P(u,v)$.
- `u_textureRotationAngle`: The current rotation angle in radians.

**Code Logic:**

```glsl
void main() {
    // Apply texture rotation around the specified center point
    vec2 center = u_textureRotationCenter;
    vec2 offset = v_texCoord - center;
    float cosAngle = cos(u_textureRotationAngle);
    float sinAngle = sin(u_textureRotationAngle);
    vec2 rotated = vec2(
        offset.x * cosAngle - offset.y * sinAngle,
        offset.x * sinAngle + offset.y * cosAngle
    ) + center;
    
    // Sample textures with rotated coordinates
    vec4 diffuseColor = texture2D(u_diffuseTexture, rotated);
    // ... additional texture sampling and lighting calculations ...
}
```

This shader code explicitly follows the $T_2 \cdot R \cdot T_1$ operational order required by the theory. Note that aspect ratio correction is not implemented in the current version, as the rotation is applied directly in normalized UV space.

## 3.4 Input Handling and State Management

The requirement to move the pivot point using the keyboard necessitates an event-driven input system linked to the render loop.

### State Object

The application uses a class-based architecture (`WebGLApp`). The state is stored as instance properties:

```javascript
this.textureRotation = {
    centerU: 0.5,  // Center point in u parameter space (0-1)
    centerV: 0.5,  // Center point in v parameter space (0-1)
    angle: 0.0     // Rotation angle in radians
};

this.keysPressed = new Set();  // Tracks active keys
```

### Event Listeners

We attach `keydown` and `keyup` listeners to multiple targets (document, window, and canvas) for maximum compatibility. These listeners add/remove keys from a `Set` data structure. This approach is superior to handling logic directly inside the event handler because it decouples the input rate (dependent on OS key repeat settings) from the frame rate (dependent on the GPU).

### Update Loop

Inside the `requestAnimationFrame` loop, we update the pivot based on the active keys:

```javascript
_handleTextureRotationInput() {
    const moveSpeed = 0.02; // Speed of movement in texture space per frame
    
    if (this.keysPressed.has('a')) {
        this.textureRotation.centerU = Math.max(0.0, 
            this.textureRotation.centerU - moveSpeed);
    }
    if (this.keysPressed.has('d')) {
        this.textureRotation.centerU = Math.min(1.0, 
            this.textureRotation.centerU + moveSpeed);
    }
    if (this.keysPressed.has('s')) {
        this.textureRotation.centerV = Math.max(0.0, 
            this.textureRotation.centerV - moveSpeed);
    }
    if (this.keysPressed.has('w')) {
        this.textureRotation.centerV = Math.min(1.0, 
            this.textureRotation.centerV + moveSpeed);
    }
}
```

This logic satisfies the requirement to "Move the point along the surface (u,v) space" smoothly and interactively, with coordinates clamped to the valid $[0, 1]$ range.

## 3.5 Uniform Updates

The texture rotation parameters are passed to the GPU as uniforms in the render loop:

```javascript
// Set texture rotation uniforms
if (this.uniforms.textureRotationCenterLocation) {
    this.gl.uniform2f(this.uniforms.textureRotationCenterLocation, 
        this.textureRotation.centerU, 
        this.textureRotation.centerV);
}
if (this.uniforms.textureRotationAngleLocation) {
    this.gl.uniform1f(this.uniforms.textureRotationAngleLocation, 
        this.textureRotation.angle);
}

// Continuous rotation update
this.textureRotation.angle += 0.05; // Per frame
```

**Note:** Aspect ratio correction is not implemented in the current version. The rotation is applied directly in normalized UV space, which may result in elliptical distortion on non-square viewports. This is a potential area for future enhancement.

---

# Chapter 4: User Instructions

## 4.1 System Requirements

To successfully run the Texture Rotation Control Task application, the following system specifications are required:

- **Hardware:** A generic PC or Mac with a graphics card capable of supporting WebGL 1.0 (OpenGL ES 2.0 compliant). This includes virtually all integrated and dedicated GPUs manufactured after 2012.

- **Browser:** A modern web browser with WebGL enabled. Recommended browsers include Google Chrome (v60+), Mozilla Firefox (v55+), Microsoft Edge, or Apple Safari.

- **Hosting:** Due to browser security policies (CORS - Cross-Origin Resource Sharing), WebGL cannot load textures directly from the local file system (`file://` protocol) in some browsers. The application should be served via a local web server (e.g., Python `http.server`, Node.js `http-server`, or the VS Code "Live Server" extension).

## 4.2 Launch Instructions

1. **Prepare the Files:** Ensure the project structure is intact:
   - `public/index.html` - Main HTML file
   - `src/main.js` - Entry point that imports `WebGLApp`
   - `src/app/WebGLApp.js` - Main application class
   - `src/models/WallisModel.js` - 3D model definition
   - `src/utils/mat4.js` - Matrix utilities

2. **Start Local Server:** Open a terminal in the project root directory and run:
   - **Python 3:** `python -m http.server 8000`
   - **Node:** `npx http-server`

3. **Access Application:** Open a web browser and navigate to `http://localhost:8000` (or the port specified by your server).

4. **Verification:** You should see a 3D Wallis surface with procedural textures. The textures will be rotating automatically around the center point. The UI displays the current pivot coordinates.

## 4.3 Control Scheme

The application uses a standard keyboard interface to manipulate the **Pivot Point**. The Pivot Point is the specific location on the texture surface around which the rotation occurs.

| Key | Action | Visual Result |
| :--- | :--- | :--- |
| **W** | Move Pivot Up (+V) | The center of rotation slides upward. Features at the bottom will swing wider. |
| **S** | Move Pivot Down (-V) | The center of rotation slides downward. Features at the top will swing wider. |
| **A** | Move Pivot Left (-U) | The center of rotation slides to the left. Features on the right will swing wider. |
| **D** | Move Pivot Right (+U) | The center of rotation slides to the right. Features on the left will swing wider. |

### Visual Feedback

- The texture continuously rotates to demonstrate the pivot's location.
- An HTML overlay displays the current raw $(u, v)$ coordinates of the pivot point and the rotation angle:
  - **Center U:** Current $u$ coordinate (0.0 to 1.0)
  - **Center V:** Current $v$ coordinate (0.0 to 1.0)
  - **Angle:** Current rotation angle in radians
- The rotation speed is constant (0.05 radians per frame), providing a clear visual indication of the transformation center.
- The application renders a 3D Wallis surface with procedural textures, making the rotation effect clearly visible.

## 4.4 Interface and Visualization

**Figure 1: Default State**

The texture rotates around the center $(0.5, 0.5)$. The UI overlay displays current coordinates.

![](img.png)

**Figure 2: Shifted Pivot**

By pressing **D** and **W**, the user moves the pivot to the top-right. The texture now swings around this new point, demonstrating that the rotation center has changed.

![](img_1.png)


**Figure 3: Pivot at Corner**

Moving the pivot to a corner coordinate (e.g., $(0.1, 0.1)$) shows how the texture rotates around that specific point, with the opposite corner swinging in a wide arc.

![](img_2.png)

---

# Chapter 5: Source Code Sample

Below are the critical sections of the source code demonstrating the implementation of the requirements.

## 5.1 Fragment Shader (GLSL)

This code executes for every pixel, handling the matrix math. The shader implements the pivot-based rotation transformation as described in Chapter 2. The actual implementation is embedded within a larger fragment shader that also handles lighting and normal mapping.

```glsl
uniform vec2 u_textureRotationCenter;  // User-controlled pivot point (u, v)
uniform float u_textureRotationAngle;  // Current rotation angle in radians
varying vec2 v_texCoord;                // Interpolated texture coordinates

void main() {
    // Apply texture rotation around the specified center point
    vec2 center = u_textureRotationCenter;
    vec2 offset = v_texCoord - center;
    float cosAngle = cos(u_textureRotationAngle);
    float sinAngle = sin(u_textureRotationAngle);
    vec2 rotated = vec2(
        offset.x * cosAngle - offset.y * sinAngle,
        offset.x * sinAngle + offset.y * cosAngle
    ) + center;
    
    // Sample textures with rotated coordinates
    vec4 diffuseColor = texture2D(u_diffuseTexture, rotated);
    vec4 specularColor = texture2D(u_specularTexture, rotated);
    vec3 normalMap = texture2D(u_normalTexture, rotated).rgb;
    
    // ... additional lighting and normal mapping calculations ...
}
```

**Note:** The actual implementation does not include aspect ratio correction. The rotation is applied directly in normalized UV space using the standard 2D rotation matrix.

## 5.2 State Management and Input Handling (JavaScript)

This code handles the keyboard input and updates the state that is sent to the GPU as uniforms. The implementation uses a class-based architecture.

```javascript
// In WebGLApp constructor
this.textureRotation = {
    centerU: 0.5,  // Center point in u parameter space (0-1)
    centerV: 0.5,  // Center point in v parameter space (0-1)
    angle: 0.0     // Rotation angle in radians
};

this.keysPressed = new Set();  // Tracks active keys using Set

// Input Event Listeners (attached to document, window, and canvas)
const handleKeyDown = (e) => {
    const key = (e.key || '').toLowerCase();
    if (['a', 'd', 'w', 's'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        this.keysPressed.add(key);
    }
};

const handleKeyUp = (e) => {
    const key = (e.key || '').toLowerCase();
    if (['a', 'd', 'w', 's'].includes(key)) {
        this.keysPressed.delete(key);
    }
};

document.addEventListener('keydown', handleKeyDown, true);
document.addEventListener('keyup', handleKeyUp, true);

// Update Loop (called every frame in _render method)
_handleTextureRotationInput() {
    const moveSpeed = 0.02; // Speed of movement per frame
    
    if (this.keysPressed.has('a')) {
        this.textureRotation.centerU = Math.max(0.0, 
            this.textureRotation.centerU - moveSpeed);
    }
    if (this.keysPressed.has('d')) {
        this.textureRotation.centerU = Math.min(1.0, 
            this.textureRotation.centerU + moveSpeed);
    }
    if (this.keysPressed.has('s')) {
        this.textureRotation.centerV = Math.max(0.0, 
            this.textureRotation.centerV - moveSpeed);
    }
    if (this.keysPressed.has('w')) {
        this.textureRotation.centerV = Math.min(1.0, 
            this.textureRotation.centerV + moveSpeed);
    }
}

// Continuous rotation update in render loop
this.textureRotation.angle += 0.05; // Per frame

// Update UI
_updateTextureRotationUI() {
    document.getElementById('centerUValue').textContent = 
        this.textureRotation.centerU.toFixed(3);
    document.getElementById('centerVValue').textContent = 
        this.textureRotation.centerV.toFixed(3);
    document.getElementById('angleValue').textContent = 
        this.textureRotation.angle.toFixed(2);
}
```

## 5.3 Render Loop and Uniform Updates (JavaScript)

This code demonstrates how the state is passed to the GPU and how the rendering is performed. The implementation is part of the `_render` method in the `WebGLApp` class.

```javascript
_render() {
    // Handle keyboard input for texture rotation center
    this._handleTextureRotationInput();
    
    // Update texture rotation angle (continuous rotation)
    this.textureRotation.angle += 0.05;
    
    // Keep angle in reasonable range
    if (this.textureRotation.angle > Math.PI * 2) {
        this.textureRotation.angle -= Math.PI * 2;
    }
    
    // ... setup viewport, clear buffers, bind textures ...
    
    // Set texture rotation uniforms - CRITICAL for texture rotation to work
    if (this.uniforms.textureRotationCenterLocation) {
        this.gl.uniform2f(
            this.uniforms.textureRotationCenterLocation, 
            this.textureRotation.centerU, 
            this.textureRotation.centerV
        );
    }
    if (this.uniforms.textureRotationAngleLocation) {
        this.gl.uniform1f(
            this.uniforms.textureRotationAngleLocation, 
            this.textureRotation.angle
        );
    }
    
    // Update UI with current values
    this._updateTextureRotationUI();
    
    // Render model
    if (this.model) {
        this.model.render(this.program, this.uniforms);
    }
    
    requestAnimationFrame(() => this._render());
}
```

## 5.4 Texture Creation and Configuration (JavaScript)

This code shows how the textures are created procedurally and configured with the appropriate parameters for dynamic transformations. The actual implementation creates procedural textures rather than loading from files.

```javascript
_createProceduralTexture(width, height, pixelFn) {
    const texture = this.gl.createTexture();
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    
    const imageData = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const pixel = pixelFn(x, y);
            const index = (y * width + x) * 4;
            imageData[index] = pixel[0];
            imageData[index + 1] = pixel[1];
            imageData[index + 2] = pixel[2];
            imageData[index + 3] = pixel[3];
        }
    }
    
    this.gl.texImage2D(
        this.gl.TEXTURE_2D, 0, this.gl.RGBA, 
        width, height, 0, 
        this.gl.RGBA, this.gl.UNSIGNED_BYTE, 
        imageData
    );
    
    // Set wrapping mode to REPEAT for seamless tiling
    this.gl.texParameteri(
        this.gl.TEXTURE_2D, 
        this.gl.TEXTURE_WRAP_S, 
        this.gl.REPEAT
    );
    this.gl.texParameteri(
        this.gl.TEXTURE_2D, 
        this.gl.TEXTURE_WRAP_T, 
        this.gl.REPEAT
    );
    
    // Set filtering for smooth rendering
    this.gl.texParameteri(
        this.gl.TEXTURE_2D,
        this.gl.TEXTURE_MIN_FILTER,
        this.gl.LINEAR
    );
    this.gl.texParameteri(
        this.gl.TEXTURE_2D,
        this.gl.TEXTURE_MAG_FILTER,
        this.gl.LINEAR
    );
    
    return texture;
}
```
