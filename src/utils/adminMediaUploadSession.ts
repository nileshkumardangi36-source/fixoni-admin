export type AdminUploadMetadata = {
  name: string
  tags: string[]
}

const metadataByFile = new WeakMap<File, AdminUploadMetadata>()

export function setAdminUploadMetadata(file: File, metadata: AdminUploadMetadata) {
  metadataByFile.set(file, metadata)
}

export function getAdminUploadMetadata(file: File) {
  return metadataByFile.get(file) || null
}
