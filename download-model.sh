#!/bin/sh
set -eu
dir="$HOME/.t3-brain/models/multilingual"
mkdir -p "$dir/onnx"
for file in config.json tokenizer.json tokenizer_config.json onnx/model_quantized.onnx; do
  [ ! -s "$dir/$file" ] || continue
  curl --retry 3 -fsSL "https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/main/$file" -o "$dir/$file.tmp"
  mv "$dir/$file.tmp" "$dir/$file"
done
