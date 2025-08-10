import * as THREE from "./lib/three.module.js";
import { MapControls } from "./controls/MapControls.js";
import {
  minWeightScale,
  maxWeightScale,
  weightScalingExponent,
  INITIAL_VERTEX_SHADER as vertexShaderSource,
  INITIAL_FRAGMENT_SHADER as fragmentShaderSource,
} from "./constants.js";
import { generateComponentColor } from "./utils.js";

export class ThreeManager {
  constructor(canvasContainer, scene, camera, renderer, controls, graphGroup) {
    this.canvasContainer = canvasContainer;
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.controls = controls;
    this.graphGroup = graphGroup;
    this.componentColors = new Map(); // To store component colors
  }

  setupThree() {
    const width = this.canvasContainer.clientWidth;
    const height = this.canvasContainer.clientHeight;
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertexShaderSource,
      fragmentShader: fragmentShaderSource,
      uniforms: {
        u_time: { value: 0.0 },
      },
      glslVersion: THREE.GLSL1,
    });
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x000000, 1);
    this.canvasContainer.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100000);
    this.camera.position.set(0, 0, 1000);

    this.controls = new MapControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = false;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 100;
    this.controls.maxDistance = 10000;

    this.graphGroup = new THREE.Group();
    this.scene.add(this.graphGroup);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(100, 100, 100);
    this.scene.add(directionalLight);

    this.animate();
  }

  animate() {
    this.material.uniforms.u_time.value = this.clock.getElapsedTime();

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

  resetGraph() {
    while (this.graphGroup.children.length > 0) {
      const object = this.graphGroup.children[0];
      if (object.geometry) {
        object.geometry.dispose();
      }
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose());
        } else {
          object.material.dispose();
        }
      }
      this.graphGroup.remove(object);
    }
  }

  renderGraph(nodes, links, minWeight, maxWeight, showNodes) {
    this.resetGraph();

    const weightRange = maxWeight - minWeight;
    const scaleWeight = (rawWeight) => {
      if (weightRange === 0) return 1;
      const normalized = (rawWeight - minWeight) / weightRange;
      const scaled = Math.pow(normalized, weightScalingExponent);
      return minWeightScale + scaled * (maxWeightScale - minWeightScale);
    };

    const verticesByComponent = new Map();

    links.forEach((link) => {
      if (!verticesByComponent.has(link.component)) {
        verticesByComponent.set(link.component, []);
      }
      const vertices = verticesByComponent.get(link.component);
      vertices.push(link.source.x, scaleWeight(link.weight), link.source.y);
      vertices.push(link.target.x, scaleWeight(link.weight), link.target.y);
    });

    const allVertices = [];
    const allIndices = [];
    const allColors = [];
    const allDirections = [];
    const allWeights = [];
    // let i = 0;
    links.forEach((link) => {
      //   var offset = i * 4;
      if (!this.componentColors.has(link.component)) {
        this.componentColors.set(
          link.component,
          generateComponentColor(link.component)
        );
      }
      const color = new THREE.Color(this.componentColors.get(link.component));
      const weight = scaleWeight(link.weight);

      // Add vertices for the quad (your existing code)
      allVertices.push(link.source.x, weight, link.source.y);
      allVertices.push(link.target.x, weight, link.target.y);
      //   allVertices.push(link.source.x, 0, link.source.y);
      //   allVertices.push(link.target.x, 0, link.target.y);

      // Define direction for each vertex of the quad
      // Source vertices get 0.0, Target vertices get 1.0
      allDirections.push(0.0, 1.0);

      // Add the same weight value for each vertex of the quad
      allWeights.push(weight, weight);

      //   allIndices.push(
      //     0 + offset,
      //     1 + offset,
      //     2 + offset,
      //     3 + offset,
      //     1 + offset,
      //     2 + offset
      //   );
      allColors.push(color.r, color.g, color.b);
      allColors.push(color.r, color.g, color.b);
      //   allColors.push(color.r, color.g, color.b);
      //   allColors.push(color.r, color.g, color.b);
      //   i++;
    });

    if (allVertices.length > 0) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(allVertices, 3)
      );
      geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(allColors, 3)
      );
      geometry.setAttribute(
        "a_direction",
        new THREE.Float32BufferAttribute(allDirections, 1)
      );
      geometry.setAttribute(
        "a_weight",
        new THREE.Float32BufferAttribute(allWeights, 1)
      );
    //   geometry.setIndex(allIndices);

      //   const lineSegmentsMaterial = new THREE.LineBasicMaterial({
      //     vertexColors: true,
      //   });
      //   const meshMaterial = new THREE.MeshBasicMaterial({
      //     vertexColors: true,
      //     side: THREE.DoubleSide,
      //   });

      const lineSegments = new THREE.LineSegments(
        geometry,
        // lineSegmentsMaterial
        this.material
      );
      //   const wallsMesh = new THREE.Mesh(geometry, meshMaterial);
      this.graphGroup.add(lineSegments);
      //   this.graphGroup.add(wallsMesh);
    }

    if (showNodes) {
      const nodeGeometry = new THREE.SphereGeometry(1, 3, 2);
      const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const nodeGroup = new THREE.Group();
      nodeGroup.name = "nodes";

      nodes.forEach((node) => {
        const sphere = new THREE.Mesh(nodeGeometry, nodeMaterial);
        sphere.position.set(node.x, scaleWeight(node.weight), node.y);
        nodeGroup.add(sphere);
      });

      this.graphGroup.add(nodeGroup);
    }

    const box = new THREE.Box3().setFromObject(this.graphGroup);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    this.camera.position.copy(center);
    this.camera.position.y = size.length() > 0 ? size.length() * 0.05 : 1000;
    const initialTiltOffset = size.length() * 0.01;
    this.camera.position.x += initialTiltOffset;
    this.camera.position.z += initialTiltOffset;
    this.controls.target.copy(center);
    this.controls.update();
  }
}
