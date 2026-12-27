/** 서명·도장 이미지 처리. 결과는 배경이 투명한 PNG */

const MAX_SIDE = 800;
export const STAMP_COLOR = '#c8201e';

const createCanvas = (width: number, height: number) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true })! };
};

/** 사진을 읽어 다루기 쉬운 크기로 줄인다 */
export const readImage = async (file: File): Promise<ImageData> => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const { ctx } = createCanvas(width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return ctx.getImageData(0, 0, width, height);
};

const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** 가장자리 색을 배경색으로 본다. 가장자리가 이미 투명하면 null */
const findBackground = ({ data, width, height }: ImageData) => {
  const channels: [number[], number[], number[]] = [[], [], []];
  let total = 0;
  for (let y = 0; y < height; y++) {
    const step = y === 0 || y === height - 1 ? 1 : Math.max(1, width - 1);
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      total++;
      if (data[i + 3] < 128) continue;
      channels.forEach((channel, c) => channel.push(data[i + c]));
    }
  }
  return channels[0].length < total / 2 ? null : channels.map(median);
};

/** 배경색과 비슷한 부분을 투명하게 만든다. strength(1~100)가 클수록 많이 지운다 */
export const removeBackground = (image: ImageData, strength: number): ImageData => {
  const background = findBackground(image);
  const data = new Uint8ClampedArray(image.data);
  if (background) {
    const from = strength * 1.6;
    // 경계가 거칠지 않게 조금씩 투명해진다
    const range = 30;
    for (let i = 0; i < data.length; i += 4) {
      const distance = Math.hypot(
        data[i] - background[0],
        data[i + 1] - background[1],
        data[i + 2] - background[2],
      );
      data[i + 3] *= Math.min(1, Math.max(0, (distance - from) / range));
    }
  }
  return new ImageData(data, image.width, image.height);
};

/** 투명한 여백을 잘라 PNG 로 만든다. 남은 그림이 없으면 null */
export const toPng = (image: ImageData): string | null => {
  const { data, width, height } = image;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= 40) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const [cropWidth, cropHeight] = [right - left + 1, bottom - top + 1];
  if (Math.max(cropWidth, cropHeight) < 20) return null;
  const { canvas, ctx } = createCanvas(cropWidth, cropHeight);
  ctx.putImageData(image, -left, -top);
  return canvas.toDataURL('image/png');
};

/** 도장 안의 글자 배치. 오른쪽 위에서 아래로 읽는다 (세 글자면 '인'을 붙인다) */
export const layoutStamp = (name: string): string[][] => {
  const letters = [...name.replace(/\s/g, '')].slice(0, 9);
  if (letters.length === 3) letters.push('인');
  if (letters.length <= 2) return [letters];
  const rows = Math.ceil(Math.sqrt(letters.length));
  const columns: string[][] = [];
  for (let i = 0; i < letters.length; i += rows) columns.push(letters.slice(i, i + rows));
  return columns.reverse();
};

/** 이름으로 둥근 도장을 만든다 */
export const createStamp = (name: string): string | null => {
  const columns = layoutStamp(name);
  if (!columns[0]?.length) return null;
  const size = 400;
  const { canvas, ctx } = createCanvas(size, size);
  ctx.strokeStyle = STAMP_COLOR;
  ctx.fillStyle = STAMP_COLOR;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 12, 0, Math.PI * 2);
  ctx.stroke();

  const rows = Math.max(...columns.map((column) => column.length));
  const cell = (size * 0.66) / Math.max(rows, columns.length);
  const font = Math.min(cell, size * 0.36);
  ctx.font = `700 ${font}px "Nanum Myeongjo", "AppleMyungjo", Batang, "Noto Serif KR", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  columns.forEach((column, x) =>
    column.forEach((letter, y) =>
      ctx.fillText(
        letter,
        size / 2 + (x - (columns.length - 1) / 2) * cell,
        size / 2 + (y - (column.length - 1) / 2) * cell + font * 0.04,
      ),
    ),
  );
  return canvas.toDataURL('image/png');
};
