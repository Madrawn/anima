import * as THREE from 'three';
import { ThreeManager } from './threeSetup.js';
import { DataProcessor } from './dataProcessor.js';
import { setupEventListeners } from './eventHandlers.js';
import { updateProgress, updateStats } from './utils.js';

class EdgeVisualizer {
    constructor() {
        this.canvasContainer = document.getElementById('canvas-container');
        this.progressOverlay = document.getElementById('progress-overlay');

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.graphGroup = null;

        this.showNodes = true;

        this.threeManager = new ThreeManager(this.canvasContainer, this.scene, this.camera, this.renderer, this.controls, this.graphGroup);
        this.dataProcessor = new DataProcessor();

        this.init();
    }

    async init() {
        this.threeManager.setupThree();
        this.scene = this.threeManager.scene;
        this.camera = this.threeManager.camera;
        this.renderer = this.threeManager.renderer;
        this.controls = this.threeManager.controls;
        this.graphGroup = this.threeManager.graphGroup;

        setupEventListeners(this.handleFile.bind(this), this.showNodes, this.graphGroup);
        window.addEventListener('resize', () => this.threeManager.onWindowResize());

        this.loadInitialData();
    }

    async loadInitialData() {
        this.progressOverlay.classList.add('show');
        updateProgress(0, 'Loading initial data...');
        const data = await this.dataProcessor.loadData();
        if (data) {
            this.processAndRender(data);
        }
        this.progressOverlay.classList.remove('show');
    }

    async handleFile(file) {
        this.progressOverlay.classList.add('show');
        updateProgress(0, 'Loading file...');
        const data = await this.dataProcessor.loadData(file);
        if (data) {
            this.processAndRender(data);
        }
        this.progressOverlay.classList.remove('show');
    }

    processAndRender(data) {
        updateProgress(50, 'Processing graph data...');
        const { nodes, links, originalEdgeCount, minWeight, maxWeight } = this.dataProcessor.processGraphData(data);
        updateProgress(90, 'Rendering graph...');
        this.threeManager.renderGraph(nodes, links, minWeight, maxWeight, this.showNodes);
        updateStats(links.length, originalEdgeCount, minWeight, maxWeight);
    }
}

new EdgeVisualizer();
