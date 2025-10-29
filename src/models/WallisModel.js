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
        this.normals = [];
        this.indices = [];
        this.uLines = [];
        this.vLines = [];
        this._generateSurface();
        this._setupBuffers();
    }

    _generateSurface() {
        this.vertices = [];
        this.normals = [];
        this.indices = [];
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
        
        for (let i = 0; i < this.uSegments; i++) {
            for (let j = 0; j < this.vSegments; j++) {
                const topLeft = i * (this.vSegments + 1) + j;
                const topRight = topLeft + 1;
                const bottomLeft = (i + 1) * (this.vSegments + 1) + j;
                const bottomRight = bottomLeft + 1;
                
                this.indices.push(topLeft, bottomLeft, topRight);
                this.indices.push(topRight, bottomLeft, bottomRight);
            }
        }
        
        console.log('[WallisModel] Calculating Facet Angle Weighted Average normals...');
        const calculatedNormals = this._calculateFacetAngleWeightedNormals();
        
        this.normals = [];
        for (let i = 0; i < calculatedNormals.length; i++) {
            this.normals.push(...calculatedNormals[i]);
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
        
        console.log('[WallisModel] Surface generated with Facet Angle Weighted Average normals', {
            uSegments: this.uSegments,
            vSegments: this.vSegments,
            vertices: this.vertices.length / 3,
            normals: this.normals.length / 3,
            indices: this.indices.length,
            triangles: this.indices.length / 3,
            uLines: this.uLines.length,
            vLines: this.vLines.length
        });
        
        console.log('First 3 vertices:', this.vertices.slice(0, 9));
        console.log('First 3 normals (Facet Angle Weighted):', this.normals.slice(0, 9));
        console.log('First 6 indices:', this.indices.slice(0, 6));
    }

    _calculateWallisPoint(u, v) {
        const x = v * Math.cos(u) * this.scale;
        const y = v * Math.sin(u) * this.scale;
        const z = this.c * Math.sqrt((this.a * this.a) - ((this.b * this.b) * (Math.cos(u) * Math.cos(u)))) * this.scale;
        return [x, y, z];
    }

    _calculateFacetAngleWeightedNormals() {
        const vertexNormals = new Array(this.vertices.length / 3).fill(null).map(() => [0, 0, 0]);
        const vertexAngles = new Array(this.vertices.length / 3).fill(0);
        
        for (let i = 0; i < this.indices.length; i += 3) {
            const i1 = this.indices[i];
            const i2 = this.indices[i + 1];
            const i3 = this.indices[i + 2];
            
            const v1 = [this.vertices[i1 * 3], this.vertices[i1 * 3 + 1], this.vertices[i1 * 3 + 2]];
            const v2 = [this.vertices[i2 * 3], this.vertices[i2 * 3 + 1], this.vertices[i2 * 3 + 2]];
            const v3 = [this.vertices[i3 * 3], this.vertices[i3 * 3 + 1], this.vertices[i3 * 3 + 2]];
            
            const edge1 = [v2[0] - v1[0], v2[1] - v1[1], v2[2] - v1[2]];
            const edge2 = [v3[0] - v1[0], v3[1] - v1[1], v3[2] - v1[2]];
            
            const facetNormal = [
                edge1[1] * edge2[2] - edge1[2] * edge2[1],
                edge1[2] * edge2[0] - edge1[0] * edge2[2],
                edge1[0] * edge2[1] - edge1[1] * edge2[0]
            ];

            const facetLength = Math.sqrt(facetNormal[0] * facetNormal[0] +
                                        facetNormal[1] * facetNormal[1] + 
                                        facetNormal[2] * facetNormal[2]);
            if (facetLength > 0) {
                facetNormal[0] /= facetLength;
                facetNormal[1] /= facetLength;
                facetNormal[2] /= facetLength;
            }
            
            const angle1 = this._calculateVertexAngle(v1, v2, v3);
            const angle2 = this._calculateVertexAngle(v2, v3, v1);
            const angle3 = this._calculateVertexAngle(v3, v1, v2);
            
            vertexNormals[i1][0] += facetNormal[0] * angle1;
            vertexNormals[i1][1] += facetNormal[1] * angle1;
            vertexNormals[i1][2] += facetNormal[2] * angle1;
            vertexAngles[i1] += angle1;
            
            vertexNormals[i2][0] += facetNormal[0] * angle2;
            vertexNormals[i2][1] += facetNormal[1] * angle2;
            vertexNormals[i2][2] += facetNormal[2] * angle2;
            vertexAngles[i2] += angle2;
            
            vertexNormals[i3][0] += facetNormal[0] * angle3;
            vertexNormals[i3][1] += facetNormal[1] * angle3;
            vertexNormals[i3][2] += facetNormal[2] * angle3;
            vertexAngles[i3] += angle3;
        }
        
        for (let i = 0; i < vertexNormals.length; i++) {
            const length = Math.sqrt(vertexNormals[i][0] * vertexNormals[i][0] + 
                                   vertexNormals[i][1] * vertexNormals[i][1] + 
                                   vertexNormals[i][2] * vertexNormals[i][2]);
            if (length > 0) {
                vertexNormals[i][0] /= length;
                vertexNormals[i][1] /= length;
                vertexNormals[i][2] /= length;
            } else {
                vertexNormals[i] = [0, 0, 1];
            }
        }
        
        return vertexNormals;
    }
    
    _calculateVertexAngle(vertex, neighbor1, neighbor2) {
        const v1 = [neighbor1[0] - vertex[0], neighbor1[1] - vertex[1], neighbor1[2] - vertex[2]];
        const v2 = [neighbor2[0] - vertex[0], neighbor2[1] - vertex[1], neighbor2[2] - vertex[2]];
        
        const dot = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
        
        const mag1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1] + v1[2] * v1[2]);
        const mag2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1] + v2[2] * v2[2]);
        
        if (mag1 === 0 || mag2 === 0) return 0;
        
        const cosAngle = dot / (mag1 * mag2);
        const angle = Math.acos(Math.max(-1, Math.min(1, cosAngle)));
        
        return angle;
    }

    _setupBuffers() {
        this.vertexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.vertices), this.gl.STATIC_DRAW);
        
        this.normalBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.normalBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.normals), this.gl.STATIC_DRAW);
        
        this.indexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.indices), this.gl.STATIC_DRAW);
        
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
        const normalLocation = gl.getAttribLocation(program, 'a_normal');
        
        if (positionLocation === -1) {
            console.error('Position attribute not found');
            return;
        }

        if (this.vertexBuffer && this.normalBuffer && this.indexBuffer) {
            try {
                gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
                gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
                gl.enableVertexAttribArray(positionLocation);
                
                if (normalLocation !== -1) {
                    gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
                    gl.vertexAttribPointer(normalLocation, 3, gl.FLOAT, false, 0, 0);
                    gl.enableVertexAttribArray(normalLocation);
                }
                
                gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
                gl.drawElements(gl.TRIANGLES, this.indices.length, gl.UNSIGNED_SHORT, 0);
                
                console.log('[WallisModel] Rendered', this.indices.length / 3, 'triangles');
            } catch (error) {
                console.error('[WallisModel] Error during triangle rendering:', error);
            }
        } else {
            console.warn('[WallisModel] Missing buffers:', {
                vertexBuffer: !!this.vertexBuffer,
                normalBuffer: !!this.normalBuffer,
                indexBuffer: !!this.indexBuffer
            });
        }
        
        if (uniforms.showWireframe) {
            this._renderWireframe(gl, program, uniforms);
        }
        
        const err = gl.getError();
        if (err !== gl.NO_ERROR) {
            console.error('[WallisModel] gl error code during render:', err);
        }
    }
    
    _renderWireframe(gl, program, uniforms) {
        const positionLocation = gl.getAttribLocation(program, 'a_position');
        if (positionLocation === -1) return;
        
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
    }

    dispose() {
        if (this.vertexBuffer) {
            this.gl.deleteBuffer(this.vertexBuffer);
        }
        if (this.normalBuffer) {
            this.gl.deleteBuffer(this.normalBuffer);
        }
        if (this.indexBuffer) {
            this.gl.deleteBuffer(this.indexBuffer);
        }
        if (this.uLineBuffer) {
            this.gl.deleteBuffer(this.uLineBuffer);
        }
        if (this.vLineBuffer) {
            this.gl.deleteBuffer(this.vLineBuffer);
        }
    }

}