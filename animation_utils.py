import pygame
import numpy as np
import os
import subprocess
import shutil
from tqdm import trange

def animate_graph_with_pygame(df, target_frames=100, out_dir='out', width=900, height=900, bg_color=(0, 0, 0), line_width=5, component_bin_ranges=None):
    """Saves each frame of the graph animation as a PNG file using Pygame."""

    # --- Clean and create output directory ---
    if os.path.exists(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir)
    print(f"Cleaned and created output directory '{out_dir}'.")

    total_edges = len(df)
    edges_per_frame = int(np.ceil(total_edges / target_frames))

    pygame.init()
    font = pygame.font.SysFont('Arial', 30)
    surface = pygame.Surface((width, height))
    surface.fill(bg_color)

    # --- Calculate scaling and offset ---
    x_min = min(df['first_node_x'].min(), df['last_node_x'].min())
    x_max = max(df['first_node_x'].max(), df['last_node_x'].max())
    y_min = min(df['first_node_y'].min(), df['last_node_y'].min())
    y_max = max(df['first_node_y'].max(), df['last_node_y'].max())

    padding = 0.05
    x_range = x_max - x_min
    y_range = y_max - y_min
    x_min -= x_range * padding
    x_max += x_range * padding
    y_min -= y_range * padding
    y_max += y_range * padding

    scale_x = width / (x_max - x_min)
    scale_y = height / (y_max - y_min)
    scale = min(scale_x, scale_y)

    offset_x = (width - (x_max - x_min) * scale) / 2
    offset_y = (height - (y_max - y_min) * scale) / 2

    def scale_point(x, y):
        return (int((x - x_min) * scale + offset_x), int((y - y_min) * scale + offset_y))

    # --- Create a color map for components ---
    if 'component' in df.columns:
        components = df['component'].unique()
        color_map = {}
        golden_angle = 137.50776405
        hue = 0
        for component_id in sorted(components):
            color = pygame.Color(0, 0, 0)
            color.hsla = (hue % 360, 100, 50, 100)
            color_map[component_id] = color
            hue += golden_angle
        print(f"Generated {len(color_map)} unique colors for components using the golden angle.")
    else:
        color_map = None
        print("Warning: 'component' column not found. Using default color.")

    last_edge_index = 0
    for frame in trange(target_frames):
        start_edge_index = last_edge_index
        end_edge_index = min((frame + 1) * edges_per_frame, total_edges)

        # These are the only edges we need to draw this frame
        new_edges_to_draw = df.iloc[start_edge_index:end_edge_index]

        for _, edge in new_edges_to_draw.iterrows():
            if color_map and 'component' in edge:
                line_color = color_map.get(edge['component'], (255, 255, 255))
            else:
                line_color = (0, 0, 255)

            start_pos = scale_point(edge['first_node_x'], edge['first_node_y'])
            end_pos = scale_point(edge['last_node_x'], edge['last_node_y'])
            pygame.draw.line(surface, line_color, start_pos, end_pos, line_width)

        # --- Add text overlay ---
        # To show the text, we need to draw a background rectangle first
        text_bg_rect = pygame.Rect(0, 0, width, 70) # Adjust height as needed
        surface.fill(bg_color, text_bg_rect)

        edge_count_text = f"Edges: {end_edge_index:{len(str(total_edges))}}/{total_edges}"
        text_surface = font.render(edge_count_text, True, (255, 255, 255))
        surface.blit(text_surface, (10, 10))

        if component_bin_ranges is not None and 'component_bin' in df and not new_edges_to_draw.empty:
            current_bin = df.iloc[end_edge_index - 1]['component_bin']
            bin_range = component_bin_ranges.get(current_bin, (0,0))
            bin_text = f"Drawing paths with total length between {bin_range[0]/1000:8.2f}m and {bin_range[1]/1000:8.2f}m"
            bin_surface = font.render(bin_text, True, (255, 255, 255))
            surface.blit(bin_surface, (10, 40))

        frame_filename = os.path.join(out_dir, f'frame_{frame:05d}.png')
        pygame.image.save(surface, frame_filename)

        last_edge_index = end_edge_index

    pygame.quit()
    print("\nAll frames saved.")

def create_video_from_frames(out_dir='out', output_filename='output.webm', framerate=60):
    """Creates a video from PNG frames using ffmpeg."""
    print(f"\nCreating video '{output_filename}' from frames in '{out_dir}'...")

    command = [
        'ffmpeg',
        '-framerate', str(framerate),
        '-i', os.path.join(out_dir, 'frame_%05d.png'),
        '-c:v', 'libvpx-vp9',
        '-pix_fmt', 'yuva420p',
        '-y',
        output_filename
    ]

    try:
        process = subprocess.run(
            command,
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True
        )
        print(f"Video saved successfully to '{output_filename}'")
    except FileNotFoundError:
        print("\nError: 'ffmpeg' command not found.")
        print("Please make sure ffmpeg is installed and accessible in your system's PATH.")
    except subprocess.CalledProcessError as e:
        print("\nAn error occurred during ffmpeg execution.")
        print(f"Return code: {e.returncode}")
        print("ffmpeg stdout:\n", e.stdout)
        print("ffmpeg stderr:\n", e.stderr)

