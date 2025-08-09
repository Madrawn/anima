export function setupEventListeners(handleFile, showNodes, graphGroup) {
    const fileInput = document.getElementById('file-input');
    const showNodesToggle = document.getElementById('show-nodes');
    const canvasContainer = document.getElementById('canvas-container');

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) handleFile(e.target.files[0]);
    });

    showNodesToggle.addEventListener('change', (e) => {
        showNodes = e.target.checked;
        if (graphGroup) {
            const nodes = graphGroup.getObjectByName('nodes');
            if (nodes) nodes.visible = showNodes;
        }
    });

    canvasContainer.parentElement.addEventListener('dragover', (e) => e.preventDefault());
    canvasContainer.parentElement.addEventListener('drop', (e) => {
        e.preventDefault();
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    window.addEventListener('resize', () => {
        const width = canvasContainer.clientWidth;
        const height = canvasContainer.clientHeight;
        // Assuming camera and renderer are accessible or passed
        // This part needs to be handled by the main app or ThreeManager
    });
}
