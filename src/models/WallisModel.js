export class WallisModel {
    constructor(gl, uSegments = 50, vSegments = 50, scale = 1.0) {
        this.gl = gl;
        this.uSegments = uSegments;
        this.vSegments = vSegments;
        this.scale = scale;
        this.a = 1.01;
        this.b = 1.0;
        this.c = 1.0;
        this.uMin = 0;
        this.uMax = Math.PI;
        this.vMin = -1;
        this.vMax = 1;
        this.vertices = [];
        this.uLines = [];
        this.vLines = [];
        this._generateSurface();
        this._setupBuffers();
    }

    _generateSurface() {
        this.vertices = [];
        this.uLines = [];
        this.vLines = [];
        const uStep = (this.uMax - this.uMin) / this.uSegments;
        const vStep = (this.vMax - this.vMin) / this.vSegments;
        const surfacePoints = [];
        for (let i = 0; i <= this.uSegments; i++) {
            surfacePoints[i] = [];
            const u = this.uMin + i * uStep;
            for (let j = 0; j <= this.vSegments; j++) {
                const v = this.vMin + j * vStep;
                const point = this._calculateWallisPoint(u, v);
                surfacePoints[i][j] = point;
                this.vertices.push(...point);
            }
        }
        for (let j = 0; j <= this.vSegments; j++) {
            const line = [];
            for (let i = 0; i <= this.uSegments; i++) {
                line.push(surfacePoints[i][j]);
            }
            this.uLines.push(line);
        }
        for (let i = 0; i <= this.uSegments; i++) {
            const line = [];
            for (let j = 0; j <= this.vSegments; j++) {
                line.push(surfacePoints[i][j]);
            }
            this.vLines.push(line);
        }
        console.log('[WallisModel] Surface generated', {
            uSegments: this.uSegments,
            vSegments: this.vSegments,
            vertices: this.vertices.length / 3,
            uLines: this.uLines.length,
            vLines: this.vLines.length
        });
    }

    _calculateWallisPoint(u, v) {
        const x = v * Math.cos(u) * this.scale;
        const y = v * Math.sin(u) * this.scale;
        const z = this.c * Math.sqrt((this.a * this.a) - ((this.b * this.b) * (Math.cos(u) * Math.cos(u)))) * this.scale;
        return [x, y, z];
    }

    _setupBuffers() {
        this.vertexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.vertices), this.gl.STATIC_DRAW);
        this._setupLineBuffers();
    }

    _setupLineBuffers() {
        const uLineVertices = [];
        this.uLines.forEach(line => {
            line.forEach(point => {
                uLineVertices.push(...point);
            });
        });
        this.uLineBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.uLineBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(uLineVertices), this.gl.STATIC_DRAW);
        this.uLineCount = uLineVertices.length / 3;
        const vLineVertices = [];
        this.vLines.forEach(line => {
            line.forEach(point => {
                vLineVertices.push(...point);
            });
        });
        this.vLineBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vLineBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(vLineVertices), this.gl.STATIC_DRAW);
        this.vLineCount = vLineVertices.length / 3;
        if (!this.uLineCount || !this.vLineCount) {
            console.warn('[WallisModel] Empty line buffers', { uCount: this.uLineCount, vCount: this.vLineCount });
        }
    }

    render(program, uniforms) {
        const gl = this.gl;
        if (!program) {
            console.error('[WallisModel] No program provided to render');
            return;
        }
        const positionLocation = gl.getAttribLocation(program, 'a_position');
        if (positionLocation === -1) {
            console.error('Position attribute not found');
            return;
        }
        gl.enableVertexAttribArray(positionLocation);
        // Some implementations ignore lineWidth > 1, but set it anyway for visibility where supported
        if (gl.lineWidth) try { gl.lineWidth(1); } catch (_) {}
        if (!this.uLineBuffer || !this.vLineBuffer) {
            console.error('[WallisModel] Line buffers not initialized');
            return;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.uLineBuffer);
        gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
        if (uniforms.colorLocation) gl.uniform3f(uniforms.colorLocation, 1.0, 0.0, 0.0);
        for (let i = 0; i < this.uLines.length; i++) {
            const startIndex = i * (this.uSegments + 1);
            gl.drawArrays(gl.LINE_STRIP, startIndex, this.uSegments + 1);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vLineBuffer);
        gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
        if (uniforms.colorLocation) gl.uniform3f(uniforms.colorLocation, 0.0, 0.0, 1.0);
        for (let i = 0; i < this.vLines.length; i++) {
            const startIndex = i * (this.vSegments + 1);
            gl.drawArrays(gl.LINE_STRIP, startIndex, this.vSegments + 1);
        }
        const err = gl.getError();
        if (err !== gl.NO_ERROR) {
            console.error('[WallisModel] gl error code during render:', err);
        }
    }

    dispose() {
        if (this.vertexBuffer) {
            this.gl.deleteBuffer(this.vertexBuffer);
        }
        if (this.uLineBuffer) {
            this.gl.deleteBuffer(this.uLineBuffer);
        }
        if (this.vLineBuffer) {
            this.gl.deleteBuffer(this.vLineBuffer);
        }
    }

}