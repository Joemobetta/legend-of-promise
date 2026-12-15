/**
 * Local-only image picker and preview for the Studio.
 * No file leaves the browser and no art is bundled with the shell.
 */

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Markup for the Studio artwork preview card. Call `mountImageUpload` after inserting it. */
export function imageUploadMarkup(): string {
  return `
    <div class="upload" data-upload>
      <input
        class="visually-hidden"
        id="studio-image-input"
        data-upload-input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
      />
      <div class="upload-empty" data-upload-empty>
        <label class="btn btn-secondary btn-small" for="studio-image-input">Choose image</label>
        <p class="hint">PNG, JPG, WebP or GIF, up to 3 MB. Preview stays in this browser.</p>
      </div>
      <div class="upload-preview" data-upload-preview hidden>
        <img class="upload-img" data-upload-img alt="Selected artwork preview" />
        <div class="upload-meta">
          <p class="upload-name" data-upload-name></p>
          <p class="hint" data-upload-details></p>
        </div>
        <div class="button-row">
          <label class="btn btn-secondary btn-small" for="studio-image-input">Replace</label>
          <button type="button" class="btn btn-secondary btn-small" data-upload-remove>Remove</button>
        </div>
      </div>
      <p class="form-error" data-upload-error role="alert" hidden></p>
    </div>
  `;
}

/** Connect the file input, preview, and remove button inside `root`. */
export function mountImageUpload(root: ParentNode): void {
  const upload = root.querySelector<HTMLElement>('[data-upload]');
  const input = root.querySelector<HTMLInputElement>('[data-upload-input]');
  const emptyState = root.querySelector<HTMLElement>('[data-upload-empty]');
  const preview = root.querySelector<HTMLElement>('[data-upload-preview]');
  const image = root.querySelector<HTMLImageElement>('[data-upload-img]');
  const nameElement = root.querySelector<HTMLElement>('[data-upload-name]');
  const detailsElement = root.querySelector<HTMLElement>('[data-upload-details]');
  const removeButton = root.querySelector<HTMLButtonElement>('[data-upload-remove]');
  const errorElement = root.querySelector<HTMLElement>('[data-upload-error]');
  if (
    !upload ||
    !input ||
    !emptyState ||
    !preview ||
    !image ||
    !nameElement ||
    !detailsElement ||
    !removeButton ||
    !errorElement
  ) {
    return;
  }

  let previewUrl: string | null = null;

  const showError = (message: string): void => {
    errorElement.textContent = message;
    errorElement.hidden = false;
  };

  const clearError = (): void => {
    errorElement.textContent = '';
    errorElement.hidden = true;
  };

  const clearPreview = (): void => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
    image.removeAttribute('src');
    nameElement.textContent = '';
    detailsElement.textContent = '';
    preview.hidden = true;
    emptyState.hidden = false;
    input.value = '';
  };

  input.addEventListener('change', () => {
    clearError();
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      clearPreview();
      showError('Choose a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      clearPreview();
      showError('That image is larger than 3 MB. Choose a smaller file.');
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    previewUrl = URL.createObjectURL(file);
    image.onload = () => {
      if (!previewUrl) {
        return;
      }
      nameElement.textContent = file.name;
      detailsElement.textContent = `${formatBytes(file.size)} · ${image.naturalWidth} × ${image.naturalHeight} px · Local preview only`;
      emptyState.hidden = true;
      preview.hidden = false;
    };
    image.onerror = () => {
      clearPreview();
      showError('This image could not be loaded. Try another file.');
    };
    image.src = previewUrl;
  });

  removeButton.addEventListener('click', () => {
    clearError();
    clearPreview();
    input.focus();
  });
}
