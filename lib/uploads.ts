export async function uploadFileToConvexStorage(uploadUrl: string, file: File) {
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      "Content-Type": file.type || "application/octet-stream",
    },
    body: file,
  });

  if (!response.ok) {
    throw new Error(
      `Upload failed for ${file.name}. Please try again.`,
    );
  }

  const body = (await response.json()) as { storageId?: string };

  if (!body.storageId) {
    throw new Error(
      `Upload did not return a storage id for ${file.name}.`,
    );
  }

  return body.storageId;
}
