import OPFSHelper from "../../Util/opfsHelper.js";
import LupisPackageHelper from "../../Util/LupisPackageHelper.js";

let __textureID = 1;

export default class GLImageResource {
  constructor(gl) {
    this.gl = gl;
  }

  async _getOpfsBlobUrl(projectId, fileName) {
    return await OPFSHelper.createBlobUrl(projectId, fileName);
  }

  async loadTextureFromAsset(asset, opfsConfig) {
    let objectUrl = null;
    let srcForImage = '';

    const ext = asset.meta?.extension || '';
    const isOpfsMode = typeof opfsConfig === 'object' && opfsConfig !== null && opfsConfig.projectId;

    if (asset.fileKey && (ext || asset.meta?.lupisDataFile)) {
      const rawFileName = `${asset.fileKey}${ext}`;
      const protectedFileName = asset.meta?.lupisDataFile || `${asset.fileKey}.lupisdata`;

      if (isOpfsMode) {
        objectUrl = await this._getOpfsBlobUrl(opfsConfig.projectId, rawFileName);
        srcForImage = objectUrl;
      } else if (typeof opfsConfig === 'string' && opfsConfig.length > 0) {
        const cleanBaseURL = LupisPackageHelper.resolveAssetBaseUrl(opfsConfig);
        const targetFile = (asset.meta?.protected || asset.meta?.lupisDataFile) ? protectedFileName : rawFileName;

        if (asset.fileUrl && (asset.fileUrl.startsWith('http') || asset.fileUrl.startsWith('/')) && !asset.meta?.protected) {
          srcForImage = asset.fileUrl;
        } else {
          srcForImage = `${cleanBaseURL}/assets/${targetFile}`;
        }
      } else {
        srcForImage = asset.fileUrl || rawFileName;
      }
    } else {
      srcForImage = asset.fileUrl || '';
    }

    try {
      if (!isOpfsMode && srcForImage && !srcForImage.startsWith('blob:') && !srcForImage.startsWith('data:')) {
        if (srcForImage.endsWith('.lupisdata') || asset.meta?.protected || LupisPackageHelper.hasVirtualArchive()) {
          objectUrl = await LupisPackageHelper.createDecodedBlobUrl(srcForImage);
          srcForImage = objectUrl;
        } else if (asset.fileKey && typeof opfsConfig === 'string' && opfsConfig.length > 0) {
          try {
            objectUrl = await LupisPackageHelper.createDecodedBlobUrl(srcForImage);
            srcForImage = objectUrl;
          } catch {
            const cleanBaseURL = LupisPackageHelper.resolveAssetBaseUrl(opfsConfig);
            const fallbackProtectedUrl = `${cleanBaseURL}/assets/${asset.fileKey}.lupisdata`;
            objectUrl = await LupisPackageHelper.createDecodedBlobUrl(fallbackProtectedUrl);
            srcForImage = objectUrl;
          }
        }
      }

      const img = await this._loadImage(srcForImage);
      const textureData = this._uploadToGPU(img);
      textureData.src = srcForImage;
      textureData.image = null;
      
      if (asset.meta?.dimensions) {
        if (!asset.meta.dimensions.w) asset.meta.dimensions.w = textureData.width;
        if (!asset.meta.dimensions.h) asset.meta.dimensions.h = textureData.height;
      }

      return textureData;
    } finally {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  async _loadImage(url) {
    if (typeof createImageBitmap === 'function' && typeof fetch === 'function' && (url.startsWith('blob:') || url.startsWith('data:'))) {
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        return await createImageBitmap(blob);
      } catch {
        // Fallback to HTMLImageElement
      }
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!url.startsWith('blob:') && !url.startsWith('data:')) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
      img.src = url;
    });
  }

  async load(url, config = {}) {
    let targetUrl = url;
    let isBlob = false;

    if (url.startsWith('opfs://')) {
      const parsed = OPFSHelper.parseOpfsUrl(url);
      if (parsed) {
        targetUrl = await OPFSHelper.createBlobUrl(parsed.projectId, parsed.fileName);
        isBlob = true;
      }
    } else if (url.endsWith('.lupisdata') || LupisPackageHelper.hasVirtualArchive()) {
      targetUrl = await LupisPackageHelper.createDecodedBlobUrl(url);
      isBlob = true;
    }

    try {
      const img = await this._loadImage(targetUrl);
      return this._uploadToGPU(img);
    } finally {
      if (isBlob) {
        URL.revokeObjectURL(targetUrl);
      }
    }
  }

  _uploadToGPU(image) {
    const gl = this.gl;
    let source = image;
    let texWidth = image.width;
    let texHeight = image.height;
    let isBitmap = typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap;

    const maxTexSize = typeof gl.getParameter === "function" && gl.MAX_TEXTURE_SIZE
      ? gl.getParameter(gl.MAX_TEXTURE_SIZE)
      : 0;

    if (maxTexSize > 0 && (texWidth > maxTexSize || texHeight > maxTexSize)) {
      const scale = Math.min(maxTexSize / texWidth, maxTexSize / texHeight);
      const nextW = Math.max(1, Math.floor(texWidth * scale));
      const nextH = Math.max(1, Math.floor(texHeight * scale));
      if (typeof document !== "undefined") {
        const off = document.createElement("canvas");
        off.width = nextW;
        off.height = nextH;
        const ctx = off.getContext("2d");
        if (ctx) {
          ctx.drawImage(image, 0, 0, nextW, nextH);
          source = off;
          texWidth = nextW;
          texHeight = nextH;
        }
      }
      console.warn(`[GLImageResource] Texture exceeded MAX_TEXTURE_SIZE (${maxTexSize}); scaled to ${texWidth}x${texHeight}.`);
    }

    const tex = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindTexture(gl.TEXTURE_2D, null);

    // Release decoded pixel buffer from JS RAM after uploading to GPU VRAM
    if (isBitmap && typeof image.close === "function") {
      image.close();
    } else if (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement) {
      image.onload = null;
      image.onerror = null;
    }

    return {
      id: __textureID++,
      type: "gl",
      glTexture: tex,
      width: texWidth,
      height: texHeight,
      image: null
    };
  }

  disposeTexture(textureData) {
    if (!this.gl || !textureData?.glTexture) return;
    this.gl.deleteTexture(textureData.glTexture);
    textureData.glTexture = null;
  }
}
