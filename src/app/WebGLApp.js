import {
    mat4
} from "../utils/mat4.js";
import {
    WallisModel
} from "../models/WallisModel.js";

export class WebGLApp {
    constructor() {
        this.canvas = document.getElementById('glCanvas');
        if (!this.canvas) {
            console.error('[WebGLApp] Canvas with id "glCanvas" not found');
            return;
        }

        this.gl = this.canvas.getContext('webgl') || this.canvas.getContext('experimental-webgl');
        if (!this.gl) {
            console.error('[WebGLApp] WebGL not supported by this browser/context');
            alert('WebGL not supported');
            return;
        }

        this.model = null;
        this.program = null;
        this.uniforms = {};

        this.modelMatrix = mat4.create();
        this.viewMatrix = mat4.create();
        this.projectionMatrix = mat4.create();
        this.mvpMatrix = mat4.create();

        this.camera = {
            position: [0, 0, 5],
            target: [0, 0, 0],
            up: [0, 1, 0]
        };
        this.mouse = {
            isDown: false,
            lastX: 0,
            lastY: 0
        };
        this.rotationX = 0;
        this.rotationY = 0;
        this.lightAngle = 0;
        this.showWireframe = false;
        
        this.lighting = {
            ambientColor: [0.2, 0.2, 0.3],
            ambientIntensity: 0.3,
            lightColor: [1.0, 1.0, 1.0],
            diffuseIntensity: 0.7,
            specularIntensity: 0.5,
            specularShininess: 32.0
        };

        this.init();
    }

    init() {
        console.log('[WebGLApp] init');
        this._setupShaders();
        if (!this.program) {
            console.error('[WebGLApp] Shader program not created');
            return;
        }
        this._setupModel();
        this._setupEventListeners();
        this._setupMatrices();
        this._render();
    }

    _setupShaders() {
        const vertexShaderSource = `
            attribute vec4 a_position;
            attribute vec3 a_normal;
            attribute vec2 a_texCoord;
            attribute vec3 a_tangent;
            attribute vec3 a_bitangent;
            
            uniform mat4 u_mvpMatrix;
            uniform mat4 u_modelMatrix;
            uniform mat4 u_viewMatrix;
            uniform vec3 u_lightPosition;
            uniform vec3 u_viewerPosition;
            
            varying vec3 v_worldPosition;
            varying vec3 v_worldNormal;
            varying vec2 v_texCoord;
            varying vec3 v_tangent;
            varying vec3 v_bitangent;
            varying vec3 v_lightDirection;
            varying vec3 v_viewDirection;
            
            void main() {
                gl_Position = u_mvpMatrix * a_position;
                
                // Transform vertex to world space
                v_worldPosition = (u_modelMatrix * a_position).xyz;
                v_worldNormal = normalize((u_modelMatrix * vec4(a_normal, 0.0)).xyz);
                
                // Transform tangent space basis to world space
                v_tangent = normalize((u_modelMatrix * vec4(a_tangent, 0.0)).xyz);
                v_bitangent = normalize((u_modelMatrix * vec4(a_bitangent, 0.0)).xyz);
                
                // Pass texture coordinates
                v_texCoord = a_texCoord;
                
                // Calculate light and view directions
                v_lightDirection = normalize(u_lightPosition - v_worldPosition);
                v_viewDirection = normalize(u_viewerPosition - v_worldPosition);
            }
        `;
        const fragmentShaderSource = `
            precision mediump float;
            
            uniform vec3 u_lightColor;
            uniform vec3 u_ambientColor;
            uniform float u_ambientIntensity;
            uniform float u_diffuseIntensity;
            uniform float u_specularIntensity;
            uniform float u_specularShininess;
            
            uniform sampler2D u_diffuseTexture;
            uniform sampler2D u_specularTexture;
            uniform sampler2D u_normalTexture;
            
            varying vec3 v_worldPosition;
            varying vec3 v_worldNormal;
            varying vec2 v_texCoord;
            varying vec3 v_tangent;
            varying vec3 v_bitangent;
            varying vec3 v_lightDirection;
            varying vec3 v_viewDirection;
            
            void main() {
                // Sample textures
                vec4 diffuseColor = texture2D(u_diffuseTexture, v_texCoord);
                vec4 specularColor = texture2D(u_specularTexture, v_texCoord);
                vec3 normalMap = texture2D(u_normalTexture, v_texCoord).rgb;
                
                // Transform normal from [0,1] to [-1,1] range
                vec3 normalFromTexture = normalize(normalMap * 2.0 - 1.0);
                
                // Build TBN matrix (Tangent-Bitangent-Normal) for normal mapping
                // Re-orthogonalize to ensure orthonormal basis (prioritizing normal)
                vec3 N = normalize(v_worldNormal);
                vec3 T = normalize(v_tangent);
                vec3 B = normalize(v_bitangent);
                
                // Gram-Schmidt: make T orthogonal to N
                T = normalize(T - dot(T, N) * N);
                // Make B orthogonal to both N and T
                B = normalize(B - dot(B, N) * N - dot(B, T) * T);
                
                // Build TBN matrix
                mat3 TBN = mat3(T, B, N);
                
                // Transform normal from tangent space to world space
                vec3 normal = normalize(TBN * normalFromTexture);
                
                // Normalize interpolated vectors
                vec3 lightDir = normalize(v_lightDirection);
                vec3 viewDir = normalize(v_viewDirection);
                
                // Ambient lighting
                vec3 ambient = u_ambientColor * u_ambientIntensity * diffuseColor.rgb;
                
                // Diffuse lighting (modulated by diffuse texture)
                float diff = max(dot(normal, lightDir), 0.0);
                vec3 diffuse = u_lightColor * diff * u_diffuseIntensity * diffuseColor.rgb;
                
                // Specular lighting (modulated by specular texture)
                vec3 reflectDir = reflect(-lightDir, normal);
                float spec = pow(max(dot(viewDir, reflectDir), 0.0), u_specularShininess);
                vec3 specular = u_lightColor * spec * u_specularIntensity * specularColor.rgb;
                
                // Combine all lighting components
                vec3 result = ambient + diffuse + specular;
                gl_FragColor = vec4(result, diffuseColor.a);
            }
        `;
        const vertexShader = this._createShader(this.gl.VERTEX_SHADER, vertexShaderSource);
        const fragmentShader = this._createShader(this.gl.FRAGMENT_SHADER, fragmentShaderSource);
        if (!vertexShader || !fragmentShader) {
            console.error('[WebGLApp] Failed to compile shaders');
            return;
        }
        this.program = this._createProgram(vertexShader, fragmentShader);
        if (!this.program) {
            console.error('[WebGLApp] Failed to link program');
            return;
        }
        this.gl.useProgram(this.program);
        this.uniforms.mvpMatrixLocation = this.gl.getUniformLocation(this.program, 'u_mvpMatrix');
        this.uniforms.modelMatrixLocation = this.gl.getUniformLocation(this.program, 'u_modelMatrix');
        this.uniforms.viewMatrixLocation = this.gl.getUniformLocation(this.program, 'u_viewMatrix');
        this.uniforms.lightPositionLocation = this.gl.getUniformLocation(this.program, 'u_lightPosition');
        this.uniforms.viewerPositionLocation = this.gl.getUniformLocation(this.program, 'u_viewerPosition');
        this.uniforms.lightColorLocation = this.gl.getUniformLocation(this.program, 'u_lightColor');
        this.uniforms.ambientColorLocation = this.gl.getUniformLocation(this.program, 'u_ambientColor');
        this.uniforms.ambientIntensityLocation = this.gl.getUniformLocation(this.program, 'u_ambientIntensity');
        this.uniforms.diffuseIntensityLocation = this.gl.getUniformLocation(this.program, 'u_diffuseIntensity');
        this.uniforms.specularIntensityLocation = this.gl.getUniformLocation(this.program, 'u_specularIntensity');
        this.uniforms.specularShininessLocation = this.gl.getUniformLocation(this.program, 'u_specularShininess');
        this.uniforms.diffuseTextureLocation = this.gl.getUniformLocation(this.program, 'u_diffuseTexture');
        this.uniforms.specularTextureLocation = this.gl.getUniformLocation(this.program, 'u_specularTexture');
        this.uniforms.normalTextureLocation = this.gl.getUniformLocation(this.program, 'u_normalTexture');
        if (!this.uniforms.mvpMatrixLocation) {
            console.warn('[WebGLApp] Uniform locations might be null');
        }
        
        this.textures = {
            diffuse: null,
            specular: null,
            normal: null
        };
        this._loadTextures();
    }

    _createShader(type, source) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);
        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            console.error('Shader compilation error:', this.gl.getShaderInfoLog(shader));
            console.error('Shader source:', source);
            this.gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    _createProgram(vertexShader, fragmentShader) {
        const program = this.gl.createProgram();
        this.gl.attachShader(program, vertexShader);
        this.gl.attachShader(program, fragmentShader);
        this.gl.linkProgram(program);
        if (!this.gl.getProgramParameter(program, this.gl.LINK_STATUS)) {
            console.error('Program linking error:', this.gl.getProgramInfoLog(program));
            this.gl.deleteProgram(program);
            return null;
        }
        return program;
    }

    _loadTextures() {
        this.textures.diffuse = this._createProceduralTexture(256, 256, (x, y) => {
            const pattern = Math.sin(x * 0.1) * Math.cos(y * 0.1) * 0.3 + 0.7;
            return [
                Math.floor(200 * pattern), // R
                Math.floor(150 * pattern), // G
                Math.floor(100 * pattern), // B
                255 // A
            ];
        });
        
        this.textures.specular = this._createProceduralTexture(256, 256, (x, y) => {
            const pattern = Math.sin(x * 0.2) * Math.cos(y * 0.2) * 0.4 + 0.6;
            const spec = Math.floor(255 * pattern);
            return [spec, spec, spec, 255];
        });
        
        this.textures.normal = this._createProceduralTexture(256, 256, (x, y) => {
            const nx = (Math.sin(x * 0.15) * Math.cos(y * 0.15)) * 0.5;
            const ny = (Math.cos(x * 0.15) * Math.sin(y * 0.15)) * 0.5;
            const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
            return [
                Math.floor((nx * 0.5 + 0.5) * 255),
                Math.floor((ny * 0.5 + 0.5) * 255),
                Math.floor((nz * 0.5 + 0.5) * 255),
                255
            ];
        });
        
        console.log('[WebGLApp] Textures created');
    }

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
        
        this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, width, height, 0, this.gl.RGBA, this.gl.UNSIGNED_BYTE, imageData);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.REPEAT);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.REPEAT);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
        
        return texture;
    }

    _setupModel() {
        const uSegments = parseInt(document.getElementById('uSegments').value);
        const vSegments = parseInt(document.getElementById('vSegments').value);
        const scale = parseFloat(document.getElementById('scale').value);
        this.model = new WallisModel(this.gl, uSegments, vSegments, scale);
        console.log('[WebGLApp] Model created', { uSegments, vSegments, scale });
    }

    _setupMatrices() {
        this._resizeCanvasToDisplaySize();
        const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
        mat4.perspective(this.projectionMatrix, Math.PI / 4, aspect, 0.1, 100.0);
        mat4.lookAt(this.viewMatrix, this.camera.position, this.camera.target, this.camera.up);
        mat4.identity(this.modelMatrix);
        this._updateModelMatrix();
    }

    _setupEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => {
            this.mouse.isDown = true;
            this.mouse.lastX = e.clientX;
            this.mouse.lastY = e.clientY;
        });
        this.canvas.addEventListener('mouseup', () => {
            this.mouse.isDown = false;
        });
        this.canvas.addEventListener('mousemove', (e) => {
            if (!this.mouse.isDown) return;
            const deltaX = e.clientX - this.mouse.lastX;
            const deltaY = e.clientY - this.mouse.lastY;
            this.rotationY += deltaX * 0.01;
            this.rotationX += deltaY * 0.01;
            this.mouse.lastX = e.clientX;
            this.mouse.lastY = e.clientY;
            this._updateModelMatrix();
        });
        document.getElementById('uSegments').addEventListener('input', (e) => {
            document.getElementById('uSegmentsValue').textContent = e.target.value;
            this._updateModel();
        });
        document.getElementById('vSegments').addEventListener('input', (e) => {
            document.getElementById('vSegmentsValue').textContent = e.target.value;
            this._updateModel();
        });
        document.getElementById('scale').addEventListener('input', (e) => {
            document.getElementById('scaleValue').textContent = e.target.value;
            this._updateModel();
        });
        document.getElementById('resetView').addEventListener('click', () => {
            this.rotationX = 0;
            this.rotationY = 0;
            this._updateModelMatrix();
        });
        document.getElementById('showWireframe').addEventListener('change', (e) => {
            this.showWireframe = e.target.checked;
        });
        
        document.getElementById('ambientIntensity').addEventListener('input', (e) => {
            this.lighting.ambientIntensity = parseFloat(e.target.value);
            document.getElementById('ambientIntensityValue').textContent = e.target.value;
        });
        document.getElementById('diffuseIntensity').addEventListener('input', (e) => {
            this.lighting.diffuseIntensity = parseFloat(e.target.value);
            document.getElementById('diffuseIntensityValue').textContent = e.target.value;
        });
        document.getElementById('specularIntensity').addEventListener('input', (e) => {
            this.lighting.specularIntensity = parseFloat(e.target.value);
            document.getElementById('specularIntensityValue').textContent = e.target.value;
        });
        document.getElementById('specularShininess').addEventListener('input', (e) => {
            this.lighting.specularShininess = parseFloat(e.target.value);
            document.getElementById('specularShininessValue').textContent = e.target.value;
        });
        
        window.addEventListener('resize', () => {
            this._setupMatrices();
        });
    }

    _updateModel() {
        if (this.model) {
            this.model.dispose();
        }
        this._setupModel();
    }

    _updateModelMatrix() {
        mat4.identity(this.modelMatrix);
        mat4.rotateX(this.modelMatrix, this.modelMatrix, this.rotationX);
        mat4.rotateY(this.modelMatrix, this.modelMatrix, this.rotationY);
    }

    _render() {
        this._resizeCanvasToDisplaySize();
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        const aspect = this.canvas.width / this.canvas.height;
        mat4.perspective(this.projectionMatrix, Math.PI / 4, aspect, 0.1, 100.0);
        this.gl.clearColor(0.1, 0.1, 0.2, 1.0);
        this.gl.clearDepth(1.0);
        this.gl.disable(this.gl.CULL_FACE);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
        this.gl.useProgram(this.program);
        this.gl.enable(this.gl.DEPTH_TEST);
        this.gl.depthFunc(this.gl.LEQUAL);
        
        this.lightAngle += 0.01;
        const lightRadius = 3.0;
        const lightPosition = [
            Math.cos(this.lightAngle) * lightRadius,
            2.0,
            Math.sin(this.lightAngle) * lightRadius
        ];
        
        mat4.multiply(this.mvpMatrix, this.projectionMatrix, this.viewMatrix);
        mat4.multiply(this.mvpMatrix, this.mvpMatrix, this.modelMatrix);
        
        if (this.uniforms.mvpMatrixLocation) {
            this.gl.uniformMatrix4fv(this.uniforms.mvpMatrixLocation, false, this.mvpMatrix);
        }
        if (this.uniforms.modelMatrixLocation) {
            this.gl.uniformMatrix4fv(this.uniforms.modelMatrixLocation, false, this.modelMatrix);
        }
        if (this.uniforms.viewMatrixLocation) {
            this.gl.uniformMatrix4fv(this.uniforms.viewMatrixLocation, false, this.viewMatrix);
        }
        if (this.uniforms.lightPositionLocation) {
            this.gl.uniform3f(this.uniforms.lightPositionLocation, lightPosition[0], lightPosition[1], lightPosition[2]);
        }
        if (this.uniforms.viewerPositionLocation) {
            this.gl.uniform3f(this.uniforms.viewerPositionLocation, this.camera.position[0], this.camera.position[1], this.camera.position[2]);
        }
        if (this.uniforms.lightColorLocation) {
            this.gl.uniform3f(this.uniforms.lightColorLocation, this.lighting.lightColor[0], this.lighting.lightColor[1], this.lighting.lightColor[2]);
        }
        if (this.uniforms.ambientColorLocation) {
            this.gl.uniform3f(this.uniforms.ambientColorLocation, this.lighting.ambientColor[0], this.lighting.ambientColor[1], this.lighting.ambientColor[2]);
        }
        if (this.uniforms.ambientIntensityLocation) {
            this.gl.uniform1f(this.uniforms.ambientIntensityLocation, this.lighting.ambientIntensity);
        }
        if (this.uniforms.diffuseIntensityLocation) {
            this.gl.uniform1f(this.uniforms.diffuseIntensityLocation, this.lighting.diffuseIntensity);
        }
        if (this.uniforms.specularIntensityLocation) {
            this.gl.uniform1f(this.uniforms.specularIntensityLocation, this.lighting.specularIntensity);
        }
        if (this.uniforms.specularShininessLocation) {
            this.gl.uniform1f(this.uniforms.specularShininessLocation, this.lighting.specularShininess);
        }
        
        if (this.textures.diffuse && this.uniforms.diffuseTextureLocation) {
            this.gl.activeTexture(this.gl.TEXTURE0);
            this.gl.bindTexture(this.gl.TEXTURE_2D, this.textures.diffuse);
            this.gl.uniform1i(this.uniforms.diffuseTextureLocation, 0);
        }
        
        if (this.textures.specular && this.uniforms.specularTextureLocation) {
            this.gl.activeTexture(this.gl.TEXTURE1);
            this.gl.bindTexture(this.gl.TEXTURE_2D, this.textures.specular);
            this.gl.uniform1i(this.uniforms.specularTextureLocation, 1);
        }
        
        if (this.textures.normal && this.uniforms.normalTextureLocation) {
            this.gl.activeTexture(this.gl.TEXTURE2);
            this.gl.bindTexture(this.gl.TEXTURE_2D, this.textures.normal);
            this.gl.uniform1i(this.uniforms.normalTextureLocation, 2);
        }
        
        if (Math.floor(this.lightAngle * 100) % 1000 === 0) {
            console.log('Light position:', lightPosition);
            console.log('Camera position:', this.camera.position);
        }
        
        this.uniforms.showWireframe = this.showWireframe;
        
        if (this.model) {
            try {
                this.model.render(this.program, this.uniforms);
            } catch (error) {
                console.error('[WebGLApp] Error during model render:', error);
            }
        }
        this._debugDrawAxes();
        const err = this.gl.getError();
        if (err !== this.gl.NO_ERROR) {
            console.error('[WebGLApp] gl error code:', err);
        }
        requestAnimationFrame(() => this._render());
    }

    _resizeCanvasToDisplaySize() {
        const pixelRatio = window.devicePixelRatio || 1;
        const displayWidth = Math.floor(this.canvas.clientWidth * pixelRatio);
        const displayHeight = Math.floor(this.canvas.clientHeight * pixelRatio);
        if (this.canvas.width !== displayWidth || this.canvas.height !== displayHeight) {
            this.canvas.width = displayWidth;
            this.canvas.height = displayHeight;
        }
    }

    _debugDrawAxes() {
        if (!this._axesBuffer) {
            const axes = new Float32Array([
                -1, 0, 0,
                 1, 0, 0,
                 0,-1, 0,
                 0, 1, 0
            ]);
            this._axesBuffer = this.gl.createBuffer();
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this._axesBuffer);
            this.gl.bufferData(this.gl.ARRAY_BUFFER, axes, this.gl.STATIC_DRAW);
        } else {
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this._axesBuffer);
        }
        const positionLocation = this.gl.getAttribLocation(this.program, 'a_position');
        if (positionLocation === -1) return;
        this.gl.vertexAttribPointer(positionLocation, 3, this.gl.FLOAT, false, 0, 0);
        this.gl.enableVertexAttribArray(positionLocation);
        // Color is now provided by diffuse texture
        // if (this.uniforms.colorLocation) this.gl.uniform3f(this.uniforms.colorLocation, 1.0, 1.0, 1.0);
        const identity = mat4.identity(mat4.create());
        if (this.uniforms.mvpMatrixLocation) {
            this.gl.uniformMatrix4fv(this.uniforms.mvpMatrixLocation, false, identity);
        }
        this.gl.drawArrays(this.gl.LINES, 0, 4);
    }
}