import matplotlib.pyplot as plt

def plot_edge_length_distribution(df, output_filename='edge_length_distribution.png'):
    """Plots the distribution of edge lengths and saves it to a file."""
    plt.figure(figsize=(10, 6))
    plt.hist(df['edge_length'], bins=50, color='c', edgecolor='k', alpha=0.7)
    plt.title('Distribution of Edge Lengths')
    plt.xlabel('Edge Length')
    plt.ylabel('Frequency')
    plt.grid(True)
    plt.savefig(output_filename)
    plt.close()
    print(f"Edge length distribution plot saved to '{output_filename}'.")
