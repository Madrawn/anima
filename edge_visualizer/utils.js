export function generateComponentColor(component) {
    const hue = (component * 137.5) % 360;
    const saturation = 70 + (component % 3) * 10;
    const lightness = 60 + (component % 2) * 10;
    return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

export function updateProgress(percent, text) {
    const progressFill = document.getElementById('progress-fill');
    const progressText = document.getElementById('progress-text');
    progressFill.style.width = `${percent}%`;
    progressText.textContent = text;
}

export function updateStats(edgeCount, originalEdgeCount, minWeight, maxWeight) {
    document.getElementById('edge-count').textContent = `${edgeCount} / ${originalEdgeCount}`;
    document.getElementById('min-weight').textContent = minWeight === Infinity ? 'N/A' : minWeight.toFixed(2);
    document.getElementById('max-weight').textContent = maxWeight === -Infinity ? 'N/A' : maxWeight.toFixed(2);
}
