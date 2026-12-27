/** Just enough of the tar format to hand the owner their uploaded files in one download. */
export function tarHeader(name: string, size: number): Buffer {
  const block = Buffer.alloc(512);
  // A name longer than the field is split at a folder; anything still too long keeps its end.
  let prefix = "";
  let short = name;
  if (Buffer.byteLength(short) > 100) {
    const cut = name.lastIndexOf("/");
    if (cut > 0) [prefix, short] = [name.slice(0, cut), name.slice(cut + 1)];
    while (Buffer.byteLength(short) > 100) short = short.slice(1);
  }
  block.write(short, 0, 100);
  block.write("0000644\0", 100);
  block.write("0000000\0", 108);
  block.write("0000000\0", 116);
  block.write(`${size.toString(8).padStart(11, "0")}\0`, 124);
  block.write(`${Math.floor(Date.now() / 1000).toString(8).padStart(11, "0")}\0`, 136);
  block.write("        ", 148);
  block.write("0", 156);
  block.write("ustar\u000000", 257);
  block.write(prefix, 345, 155);
  block.write(`${block.reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, "0")}\0 `, 148);
  return block;
}

export function tarEntry(name: string, data: Buffer): Buffer {
  return Buffer.concat([tarHeader(name, data.length), data, Buffer.alloc((512 - (data.length % 512)) % 512)]);
}
