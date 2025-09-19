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
            uniform mat4 u_mvpMatrix;
            void main() { gl_Position = u_mvpMatrix * a_position; }
        `;
        const fragmentShaderSource = `
            precision mediump float;
            uniform vec3 u_color;
            void main() { gl_FragColor = vec4(u_color, 1.0); }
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
        this.uniforms.colorLocation = this.gl.getUniformLocation(this.program, 'u_color');
        if (!this.uniforms.mvpMatrixLocation || !this.uniforms.colorLocation) {
            console.warn('[WebGLApp] Uniform locations might be null');
        }
    }

    _createShader(type, source) {
        const shader = this.gl.createShader(type);
        this.gl.shaderSource(shader, source);
        this.gl.compileShader(shader);
        if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
            console.error('Shader compilation error:', this.gl.getShaderInfoLog(shader));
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
        this.gl.clearColor(0.0, 0.0, 0.0, 1.0);
        this.gl.clearDepth(1.0);
        this.gl.disable(this.gl.CULL_FACE);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
        this.gl.useProgram(this.program);
        this.gl.enable(this.gl.DEPTH_TEST);
        this.gl.depthFunc(this.gl.LEQUAL);
        mat4.multiply(this.mvpMatrix, this.projectionMatrix, this.viewMatrix);
        mat4.multiply(this.mvpMatrix, this.mvpMatrix, this.modelMatrix);
        if (this.uniforms.mvpMatrixLocation) {
            this.gl.uniformMatrix4fv(this.uniforms.mvpMatrixLocation, false, this.mvpMatrix);
        }
        if (this.model) {
            this.model.render(this.program, this.uniforms);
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
        if (this.uniforms.colorLocation) this.gl.uniform3f(this.uniforms.colorLocation, 1.0, 1.0, 1.0);
        const identity = mat4.identity(mat4.create());
        if (this.uniforms.mvpMatrixLocation) {
            this.gl.uniformMatrix4fv(this.uniforms.mvpMatrixLocation, false, identity);
        }
        this.gl.drawArrays(this.gl.LINES, 0, 4);
    }
}