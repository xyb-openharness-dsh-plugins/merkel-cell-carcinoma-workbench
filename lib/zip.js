import { deflateRawSync, inflateRawSync } from 'node:zlib';

export function makeZip(files) {
  // Simple uncompressed or deflated ZIP creator for export bundles
  const records = [];
  let offset = 0;
  const parts = [];

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const contentBuf = Buffer.from(file.content, 'utf8');
    const crc = computeCrc32(contentBuf);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0); // Local file header signature
    header.writeUInt16LE(20, 4);         // Version needed
    header.writeUInt16LE(0, 6);          // Flags
    header.writeUInt16LE(0, 8);          // Compression method (0 = stored)
    header.writeUInt16LE(0, 10);         // Mod time
    header.writeUInt16LE(0, 12);         // Mod date
    header.writeUInt32LE(crc, 14);       // CRC32
    header.writeUInt32LE(contentBuf.length, 18); // Compressed size
    header.writeUInt32LE(contentBuf.length, 22); // Uncompressed size
    header.writeUInt16LE(nameBuf.length, 26);    // Filename length
    header.writeUInt16LE(0, 28);                 // Extra field length

    records.push({ nameBuf, crc, size: contentBuf.length, offset });
    parts.push(header, nameBuf, contentBuf);
    offset += header.length + nameBuf.length + contentBuf.length;
  }

  const cdStart = offset;
  let cdSize = 0;

  for (const r of records) {
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); // Central directory header
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0, 8);
    cd.writeUInt16LE(0, 10);
    cd.writeUInt16LE(0, 12);
    cd.writeUInt16LE(0, 14);
    cd.writeUInt32LE(r.crc, 16);
    cd.writeUInt32LE(r.size, 20);
    cd.writeUInt32LE(r.size, 24);
    cd.writeUInt16LE(r.nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(r.offset, 42);

    parts.push(cd, r.nameBuf);
    cdSize += cd.length + r.nameBuf.length;
    offset += cd.length + r.nameBuf.length;
  }

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(records.length, 8);
  eocd.writeUInt16LE(records.length, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(cdStart, 16);
  eocd.writeUInt16LE(0, 20);

  parts.push(eocd);
  return Buffer.concat(parts);
}

function computeCrc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    let byte = buf[i];
    crc = crc ^ byte;
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
