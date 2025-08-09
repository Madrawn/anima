import pandas as pd
import numpy as np

def load_data(file_path):
    """Loads graph data from a JSON file."""
    return pd.read_json(file_path)

def calculate_edge_lengths(df):
    """Calculates the length of each edge."""
    dx = df['first_node_x'] - df['last_node_x']
    dy = df['first_node_y'] - df['last_node_y']
    df['edge_length'] = np.sqrt(dx**2 + dy**2)
    return df

def print_edge_length_stats(df):
    """Prints statistics about edge lengths."""
    min_length = df['edge_length'].min()
    max_length = df['edge_length'].max()
    avg_length = df['edge_length'].mean()

    print("\n--- Edge Length Statistics ---")
    print(f"Shortest edge: {min_length:.4f}")
    print(f"Longest edge:  {max_length:.4f}")
    print(f"Average edge:  {avg_length:.4f}")
    print("----------------------------\n")

def prepare_component_data(df):
    """Sorts data by component for scanline effect."""
    component_bin_ranges = None
    if 'component' in df.columns:
        print("Calculating component sizes and sorting for scanline effect...")
        component_lengths = df.groupby('component')['edge_length'].sum()
        
        # Create bins for the component lengths
        component_bins, bin_edges = pd.qcut(component_lengths, 10, labels=False, retbins=True, duplicates='drop')
        component_bin_ranges = {i: (bin_edges[i], bin_edges[i+1]) for i in range(len(bin_edges)-1)}

        df['component_bin'] = df['component'].map(component_bins)
        df = df.sort_values(by=['component_bin', 'first_node_x']).reset_index(drop=True)
        print("Sorting complete.")
    return df, component_bin_ranges
