import * as THREE from 'three';
        import { MapControls } from 'three/addons/controls/MapControls.js';

        import simplify from 'https://cdn.skypack.dev/simplify-js';
        const zoomScaleExtent = [0.1, 10];

        // --- ADDED tweakable parameter for RDP ---
        const simplificationTolerance = 5;

        /* @tweakable minimum weight value for scaling */
        const minWeightScale = 1;
        /* @tweakable maximum weight value for scaling */
        const maxWeightScale = 400;
        /* @tweakable exponent for non-linear weight scaling (values < 1 favor small weights) */
        const weightScalingExponent = 0.2;

        class EdgeVisualizer {
            constructor() {
                // WebGL properties
                this.scene = null;
                this.camera = null;
                this.renderer = null;
                this.controls = null;
                this.graphGroup = null;
                this.canvasContainer = document.getElementById('canvas-container');

                // Data properties
                this.edges = [];
                this.minWeight = Infinity;
                this.maxWeight = -Infinity;
                this.showNodes = false;
                this.componentColors = new Map();

                // UI Elements
                this.progressOverlay = document.getElementById('progress-overlay');
                this.progressFill = document.getElementById('progress-fill');
                this.progressText = document.getElementById('progress-text');

                this.setupThree();
                this.setupEventListeners();

                this.loadInitialData();
            }

            async loadInitialData() {
                try {
                    const response = await fetch('network_plot_xl.json.gz');
                    if (!response.ok) {
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }
                    const buffer = await response.arrayBuffer();
                    const decompressed = pako.inflate(new Uint8Array(buffer), { to: 'string' });
                    const data = JSON.parse(decompressed);
                    this.processDataAndRenderGraph(data);
                } catch (error) {
                    console.error('Error loading or processing initial data:', error);
                    alert('Failed to load initial data. Please check the console for details.');
                }
            }

            setupEventListeners() {
                const fileInput = document.getElementById('file-input');
                const showNodesToggle = document.getElementById('show-nodes');

                fileInput.addEventListener('change', (e) => {
                    if (e.target.files.length > 0) this.handleFile(e.target.files[0]);
                });

                showNodesToggle.addEventListener('change', (e) => {
                    this.showNodes = e.target.checked;
                    if (this.graphGroup) {
                        const nodes = this.graphGroup.getObjectByName('nodes');
                        if (nodes) nodes.visible = this.showNodes;
                    }
                });

                this.canvasContainer.parentElement.addEventListener('dragover', (e) => e.preventDefault());
                this.canvasContainer.parentElement.addEventListener('drop', (e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files.length > 0) {
                        this.handleFile(e.dataTransfer.files[0]);
                    }
                });

                window.addEventListener('resize', () => this.onWindowResize());

            }

            setupThree() {
                const width = this.canvasContainer.clientWidth;
                const height = this.canvasContainer.clientHeight;

                // Create renderer
                this.renderer = new THREE.WebGLRenderer({ antialias: true });
                this.renderer.setSize(width, height);
                this.renderer.setClearColor(0x000000, 1);
                this.canvasContainer.appendChild(this.renderer.domElement);

                // Create scene
                this.scene = new THREE.Scene();

                // Create camera
                this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100000);
                this.camera.position.set(0, 0, 1000);

                // Create orbit controls
                this.controls = new MapControls(this.camera, this.renderer.domElement);
                this.controls.enableDamping = false;
                this.controls.dampingFactor = 0.05;
                this.controls.minDistance = 100;
                this.controls.maxDistance = 10000;

                // Create graph group
                this.graphGroup = new THREE.Group();
                this.scene.add(this.graphGroup);

                // Add lights
                const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
                this.scene.add(ambientLight);

                const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
                directionalLight.position.set(100, 100, 100);
                this.scene.add(directionalLight);

                // Start animation loop
                this.animate();
            }

            animate() {
                requestAnimationFrame(() => this.animate());
                this.controls.update();
                this.renderer.render(this.scene, this.camera);
            }

            onWindowResize() {
                const width = this.canvasContainer.clientWidth;
                const height = this.canvasContainer.clientHeight;

                this.camera.aspect = width / height;
                this.camera.updateProjectionMatrix();
                this.renderer.setSize(width, height);
            }

            async handleFile(file) {
                if (!file.name.endsWith('.json')) {
                    alert('Please upload a JSON file');
                    return;
                }
                try {
                    const text = await file.text();
                    const data = JSON.parse(text);
                    this.processDataAndRenderGraph(data);
                } catch (error) {
                    alert('Error parsing JSON file: ' + error.message);
                    console.error("File parsing error:", error);
                }
            }

            resetInterface() {
                while (this.graphGroup.children.length > 0) {
                    this.graphGroup.remove(this.graphGroup.children[0]);
                }
            }

            processDataAndRenderGraph(data) {
                if (!Array.isArray(data)) {
                    alert('JSON must contain an array of edges');
                    return;
                }

                this.progressOverlay.classList.add('show');
                this.updateProgress(0, 'Parsing data...');

                setTimeout(() => {
                    this.resetInterface();
                    this.minWeight = Infinity;
                    this.maxWeight = -Infinity;
                    this.componentColors.clear();

                    // Step 1: Group all edges by their component ID
                    this.updateProgress(10, 'Grouping components...');
                    const components = new Map();
                    data.forEach(edge => {
                        if (edge.first_node_x === undefined || edge.last_node_x === undefined) return;

                        if (!components.has(edge.component)) {
                            components.set(edge.component, { edges: [], componentId: edge.component });
                        }
                        components.get(edge.component).edges.push(edge);

                        this.minWeight = Math.min(this.minWeight, edge.weight);
                        this.maxWeight = Math.max(this.maxWeight, edge.weight);
                    });

                    // Step 2: Simplify each component graph individually
                    this.updateProgress(33, 'Simplifying component graphs...');
                    const simplifiedLinks = [];
                    const finalNodes = new Map();

                    /* @tweakable show the original edge count in stats */
                    const originalEdgeCount = data.length;

                    for (const component of components.values()) {
                        // This function deconstructs the graph, simplifies the paths, and returns the points
                        const simplifiedPaths = this.simplifyGraphComponent(component.edges);

                        // Step 3: Rebuild links and store nodes
                        for (const path of simplifiedPaths) {
                            const componentId = component.componentId;
                            const weight = path.weight;
                            if (!this.componentColors.has(componentId)) {
                                this.componentColors.set(componentId, this.generateComponentColor(componentId));
                            }

                            for (let i = 0; i < path.points.length - 1; i++) {
                                const sourceNodeData = path.points[i];
                                const targetNodeData = path.points[i + 1];

                                // Store nodes
                                if (!finalNodes.has(sourceNodeData.id)) {
                                    finalNodes.set(sourceNodeData.id, {
                                        ...sourceNodeData,
                                        x: sourceNodeData.x,
                                        y: sourceNodeData.y
                                    });
                                }
                                if (!finalNodes.has(targetNodeData.id)) {
                                    finalNodes.set(targetNodeData.id, {
                                        ...targetNodeData,
                                        x: targetNodeData.x,
                                        y: targetNodeData.y
                                    });
                                }

                                simplifiedLinks.push({
                                    source: finalNodes.get(sourceNodeData.id),
                                    target: finalNodes.get(targetNodeData.id),
                                    weight: weight,
                                    component: componentId
                                });
                            }
                        }
                    }

                    this.updateProgress(90, 'Rendering graph...');
                    this.renderGraphWithThree(Array.from(finalNodes.values()), simplifiedLinks, originalEdgeCount);

                    this.progressOverlay.classList.remove('show');
                }, 100);
            }

            simplifyGraphComponent(edges) {
                const nodes = new Map();
                const adjacency = new Map();

                // Helper to build graph data structures
                const addEdge = (nodeId, neighborNode) => {
                    if (!adjacency.has(nodeId)) adjacency.set(nodeId, []);
                    adjacency.get(nodeId).push(neighborNode);
                };

                // 1. Build nodes map and adjacency list for this component
                edges.forEach(edge => {
                    // Use original coords for ID, store coords in meters for simplification
                    const id1 = `${edge.first_node_x},${edge.first_node_y}`;
                    const id2 = `${edge.last_node_x},${edge.last_node_y}`;

                    if (!nodes.has(id1)) nodes.set(id1, { id: id1, x: edge.first_node_x / 1000, y: edge.first_node_y / 1000 });
                    if (!nodes.has(id2)) nodes.set(id2, { id: id2, x: edge.last_node_x / 1000, y: edge.last_node_y / 1000 });

                    // Store weight on the node for later retrieval
                    nodes.get(id1).weight = edge.weight;
                    nodes.get(id2).weight = edge.weight;

                    addEdge(id1, nodes.get(id2));
                    addEdge(id2, nodes.get(id1));
                });

                // 2. Identify all "special" nodes (endpoints or junctions)
                const specialNodes = new Set();
                for (const [nodeId, neighbors] of adjacency.entries()) {
                    if (neighbors.length !== 2) {
                        specialNodes.add(nodeId);
                    }
                }

                // Handle trivial case of a single edge component
                if (nodes.size === 2 && edges.length === 1) {
                    return [{
                        points: Array.from(nodes.values()),
                        weight: edges[0].weight
                    }];
                }

                const simplifiedPaths = [];
                const visited = new Set();

                // 3. Trace paths between special nodes
                for (const startNodeId of specialNodes) {
                    const neighbors = adjacency.get(startNodeId);
                    for (const neighbor of neighbors) {
                        const edgeId = [startNodeId, neighbor.id].sort().join('-');
                        if (visited.has(edgeId)) continue;

                        let path = [nodes.get(startNodeId), neighbor];
                        let prev = nodes.get(startNodeId);
                        let current = neighbor;

                        visited.add([prev.id, current.id].sort().join('-'));

                        while (!specialNodes.has(current.id)) {
                            const nextNeighbors = adjacency.get(current.id);
                            const next = nextNeighbors.find(n => n.id !== prev.id);
                            if (!next) break; // Should not happen in a well-formed graph

                            visited.add([current.id, next.id].sort().join('-'));
                            path.push(next);
                            prev = current;
                            current = next;
                        }

                        // 4. Simplify the traced path
                        const simplified = simplify(path, simplificationTolerance, true);
                        simplifiedPaths.push({
                            points: simplified,
                            weight: path[0].weight // Assume weight is constant along the path
                        });
                    }
                }
                return simplifiedPaths;
            }

            renderGraphWithThree(nodes, links, originalEdgeCount) {
                this.resetInterface();

                // --- MODIFICATION START ---
                // Compute overall weight range for scaling
                const weightRange = this.maxWeight - this.minWeight;
                const scaleWeight = (rawWeight) => {
                    if (weightRange === 0) return 1;
                    // Normalize to 0-1, then apply power for non-linear scaling
                    const normalized = (rawWeight - this.minWeight) / weightRange;
                    const scaled = Math.pow(normalized, weightScalingExponent);
                    // Map to desired scale range
                    return minWeightScale + scaled * (maxWeightScale - minWeightScale);
                };

                // Group link vertices by their component ID for batch rendering
                const verticesByComponent = new Map();

                links.forEach(link => {
                    if (!verticesByComponent.has(link.component)) {
                        verticesByComponent.set(link.component, []);
                    }
                    const vertices = verticesByComponent.get(link.component);
                    vertices.push(link.source.x, scaleWeight(link.weight), link.source.y); // Add start point
                    vertices.push(link.target.x, scaleWeight(link.weight), link.target.y); // Add end point
                });

                // Create one LineSegments object per component
                for (const [component, vertices] of verticesByComponent.entries()) {
                    const geometry = new THREE.BufferGeometry();
                    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));

                    // Use the existing component color logic
                    if (!this.componentColors.has(component)) {
                        this.componentColors.set(component, this.generateComponentColor(component));
                    }
                    const color = new THREE.Color(this.componentColors.get(component));

                    // Scale weight to a reasonable line width.
                    const material = new THREE.LineBasicMaterial({ color: color });

                    const lineSegments = new THREE.LineSegments(geometry, material);
                    this.graphGroup.add(lineSegments);
                }
                // --- MODIFICATION END ---

                // Node rendering can also be optimized, but is less critical unless
                // you have a very large number of nodes visible.
                if (this.showNodes) {
                    const nodeGeometry = new THREE.SphereGeometry(5, 8, 8);
                    const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
                    const nodeGroup = new THREE.Group();
                    nodeGroup.name = 'nodes';

                    nodes.forEach(node => {
                        const sphere = new THREE.Mesh(nodeGeometry, nodeMaterial);
                        sphere.position.set(node.x, node.y, 0);
                        nodeGroup.add(sphere);
                    });

                    this.graphGroup.add(nodeGroup);
                }

                // Center the camera on the graph
                const box = new THREE.Box3().setFromObject(this.graphGroup);
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());

                this.camera.position.copy(center);
                this.camera.position.y = size.length() > 0 ? size.length() * 1.5 : 1000; // Handle empty graph
                this.controls.target.copy(center);
                this.controls.update();

                this.updateStats(links.length, originalEdgeCount);
            }

            updateProgress(percent, text) {
                this.progressFill.style.width = `${percent}%`;
                this.progressText.textContent = text;
            }

            generateComponentColor(component) {
                const hue = (component * 137.5) % 360;
                const saturation = 70 + (component % 3) * 10;
                const lightness = 60 + (component % 2) * 10;
                return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
            }

            updateStats(edgeCount, originalEdgeCount) {
                document.getElementById('edge-count').textContent = `${edgeCount} / ${originalEdgeCount}`;
                document.getElementById('min-weight').textContent = this.minWeight === Infinity ? 'N/A' : this.minWeight.toFixed(2);
                document.getElementById('max-weight').textContent = this.maxWeight === -Infinity ? 'N/A' : this.maxWeight.toFixed(2);
            }
        }

        // Initialize the application
        new EdgeVisualizer();
