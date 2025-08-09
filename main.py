from data_processing import (
    load_data, 
    calculate_edge_lengths, 
    print_edge_length_stats, 
    prepare_component_data
)
from plotting import plot_edge_length_distribution
from animation_utils import animate_graph_with_pygame, create_video_from_frames

if __name__ == '__main__':
    # --- Configuration ---
    TARGET_FRAMES = 500
    OUTPUT_FILENAME = 'output.webm'
    FRAMES_DIR = 'out'
    JSON_FILE_PATH = r'E:\Users\yasok\Downloads\network_plot_xl\network_plot_xl.json'
    # --- End Configuration ---

    print("Loading data...")
    try:
        graph_df = load_data(JSON_FILE_PATH)
    except FileNotFoundError:
        print(f"Error: The file was not found at '{JSON_FILE_PATH}'")
        print("Please make sure the path to the JSON file is correct.")
        exit()

    graph_df = calculate_edge_lengths(graph_df)
    print_edge_length_stats(graph_df)
    plot_edge_length_distribution(graph_df)

    graph_df, component_bin_ranges = prepare_component_data(graph_df)

    print(f"Generating {TARGET_FRAMES} frames into '{FRAMES_DIR}' directory...")
    animate_graph_with_pygame(
        graph_df, 
        target_frames=TARGET_FRAMES, 
        out_dir=FRAMES_DIR, 
        component_bin_ranges=component_bin_ranges
    )

    create_video_from_frames(
        out_dir=FRAMES_DIR, 
        output_filename=OUTPUT_FILENAME, 
        framerate=30
    )

