const canvasWidth = 1200
const canvasHeight = 1600

function loadImage(source: Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const url = typeof source === 'string' ? source : URL.createObjectURL(source)

    image.onload = () => {
      if (source instanceof Blob) {
        URL.revokeObjectURL(url)
      }
      resolve(image)
    }
    image.onerror = () => {
      if (source instanceof Blob) {
        URL.revokeObjectURL(url)
      }
      reject(new Error('The selected photo could not be opened. Please choose another one.'))
    }
    image.src = url
  })
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const sourceWidth = width / scale
  const sourceHeight = height / scale
  const sourceX = (image.naturalWidth - sourceWidth) / 2
  const sourceY = (image.naturalHeight - sourceHeight) / 2
  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    x,
    y,
    width,
    height,
  )
}

export async function createFramedPhoto(photo: Blob): Promise<Blob> {
  const image = await loadImage(photo)
  const blackWordmark = await loadImage('/assets/sony-black.png')
  const wordmark = await loadImage('/assets/sony-white.png')
  const canvas = document.createElement('canvas')
  canvas.width = canvasWidth
  canvas.height = canvasHeight
  const context = canvas.getContext('2d')

  if (!context) {
    throw new Error('Your photo could not be prepared. Please try again.')
  }

  context.fillStyle = '#E8E8E8'
  context.fillRect(0, 0, canvasWidth, canvasHeight)
  context.fillStyle = '#FFFFFF'
  context.fillRect(28, 28, canvasWidth - 56, canvasHeight - 56)

  context.drawImage(blackWordmark, 68, 51, 205, 57)
  context.fillStyle = '#545454'
  context.font = '500 23px Inter, Arial, sans-serif'
  context.textAlign = 'right'
  context.fillText('WH-1000XM6  /  PHOTO STUDIO', 1130, 86)
  context.fillStyle = '#C8C8C2'
  context.fillRect(68, 122, 1064, 1)

  drawCover(context, image, 68, 148, 1064, 1220)

  context.fillStyle = '#000000'
  context.fillRect(28, 1408, canvasWidth - 56, 164)
  context.drawImage(wordmark, 68, 1456, 205, 57)
  context.fillStyle = '#545454'
  context.fillRect(313, 1447, 1, 84)
  context.textAlign = 'left'
  context.fillStyle = '#FFFFFF'
  context.font = '600 27px Inter, Arial, sans-serif'
  context.fillText('For the music.', 348, 1497)
  context.textAlign = 'left'

  return new Promise((resolve, reject) => {
    canvas.toBlob((framedPhoto) => {
      if (framedPhoto) {
        resolve(framedPhoto)
      } else {
        reject(new Error('Your framed photo could not be created. Please try again.'))
      }
    }, 'image/jpeg', 0.95)
  })
}
