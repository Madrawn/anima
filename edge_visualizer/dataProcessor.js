import simplify from 'https://cdn.skypack.dev/simplify-js';
import { simplificationTolerance } from './constants.js';
import { updateProgress } from './utils.js';

export class DataProcessor {
    constructor() {
        this.minWeight = Infinity;
        this.maxWeight = -Infinity;
        this.componentColors = new Map();
    }

    async loadData(file) {
        let data;
        if (file) {
            if (!file.name.endsWith('.json')) {
                alert('Please upload a JSON file');
                return null;
            }
            try {
                const text = await file.text();
                data = JSON.parse(text);
            } catch (error) {
                alert('Error parsing JSON file: ' + error.message);
                console.error("File parsing error:", error);
                return null;
            }
        } else {
            try {
                const response = await fetch('network_plot_xl.json.gz');
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const buffer = await response.arrayBuffer();
                const decompressed = pako.inflate(new Uint8Array(buffer), { to: 'string' });
                data = JSON.parse(decompressed);
            } catch (error) {
                console.error('Error loading or processing initial data:', error);
                alert('Failed to load initial data. Please check the console for details.');
                return null;
            }
        }

        if (!Array.isArray(data)) {
            alert('JSON must contain an array of edges');
            return null;
        }
        return data;
    }

    processGraphData(data) {
        this.minWeight = Infinity;
        this.maxWeight = -Infinity;
        this.componentColors.clear();

        updateProgress(10, 'Grouping components...');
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

        updateProgress(33, 'Simplifying component graphs...');
        const simplifiedLinks = [];
        const finalNodes = new Map();

        const originalEdgeCount = data.length;

        for (const component of components.values()) {
            const simplifiedPaths = this.simplifyGraphComponent(component.edges);

            for (const path of simplifiedPaths) {
                const componentId = component.componentId;
                const weight = path.weight;

                for (let i = 0; i < path.points.length - 1; i++) {
                    const sourceNodeData = path.points[i];
                    const targetNodeData = path.points[i + 1];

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
        return { nodes: Array.from(finalNodes.values()), links: simplifiedLinks, originalEdgeCount: originalEdgeCount, minWeight: this.minWeight, maxWeight: this.maxWeight };
    }

    simplifyGraphComponent(edges) {
        const nodes = new Map();
        const adjacency = new Map();

        const addEdge = (nodeId, neighborNode) => {
            if (!adjacency.has(nodeId)) adjacency.set(nodeId, []);
            adjacency.get(nodeId).push(neighborNode);
        };

        edges.forEach(edge => {
            const id1 = `${edge.first_node_x},${edge.first_node_y}`;
            const id2 = `${edge.last_node_x},${edge.last_node_y}`;

            if (!nodes.has(id1)) nodes.set(id1, { id: id1, x: edge.first_node_x / 1000, y: edge.first_node_y / 1000 });
            if (!nodes.has(id2)) nodes.set(id2, { id: id2, x: edge.last_node_x / 1000, y: edge.last_node_y / 1000 });

            nodes.get(id1).weight = edge.weight;
            nodes.get(id2).weight = edge.weight;

            addEdge(id1, nodes.get(id2));
            addEdge(id2, nodes.get(id1));
        });

        const specialNodes = new Set();
        for (const [nodeId, neighbors] of adjacency.entries()) {
            if (neighbors.length !== 2) {
                specialNodes.add(nodeId);
            }
        }

        if (nodes.size === 2 && edges.length === 1) {
            return [{
                points: Array.from(nodes.values()),
                weight: edges[0].weight
            }];
        }

        const simplifiedPaths = [];
        const visited = new Set();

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
                    if (!next) break;

                    visited.add([current.id, next.id].sort().join('-'));
                    path.push(next);
                    prev = current;
                    current = next;
                }

                const simplified = simplify(path, simplificationTolerance, true);
                simplifiedPaths.push({
                    points: simplified,
                    weight: path[0].weight
                });
            }
        }
        return simplifiedPaths;
    }
}
