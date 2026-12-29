"""Train from labeled browser feature vectors. No audio is sent to a server."""
import json
from pathlib import Path
import torch
from torch import nn

LABELS = ("Up", "Down", "Left", "Right", "Stop", "Run", "Unknown")


def network():
    return nn.Sequential(
        nn.Conv2d(1, 12, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
        nn.Conv2d(12, 24, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
        nn.Flatten(), nn.Linear(24 * 8 * 8, len(LABELS))
    )


if __name__ == "__main__":
    data = json.loads(Path("ml/data/samples.json").read_text())
    x = torch.tensor([row["features"] for row in data], dtype=torch.float32).reshape(len(data), 1, 32, 32)
    y = torch.tensor([LABELS.index(row["label"]) for row in data])
    if y.unique().numel() != len(LABELS):
        raise ValueError("Include all six commands and Unknown examples")
    model = network()
    optimizer = torch.optim.Adam(model.parameters(), lr=.001)
    for epoch in range(30):
        for batch in torch.randperm(len(x)).split(32):
            optimizer.zero_grad()
            loss = nn.functional.cross_entropy(model(x[batch]), y[batch])
            loss.backward()
            optimizer.step()
    torch.onnx.export(nn.Sequential(model.eval(), nn.Softmax(dim=1)).eval(), x[:1],
                      "ml/data/commands.onnx", input_names=["audio"],
                      output_names=["scores"], opset_version=17)
