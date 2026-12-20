/**************************************************
 * SCHOOL AREA SYSTEM - GOOGLE DRIVE IMAGE UPLOAD
 * Add this file to the EXISTING Apps Script project.
 * Requires existing functions:
 * getSystemConfig(), verifyAdminSession(), errorResponse(),
 * successResponse(), withScriptLock().
 **************************************************/

function handleUploadImageRequest(request) {
  request = request || {};

  const verification = verifyAdminSession(request.token);
  if (!verification.success) return verification;

  const config = getSystemConfig();
  if (!config.DRIVE_FOLDER_ID) {
    return errorResponse("ยังไม่ได้กำหนด DRIVE_FOLDER_ID ใน Script Properties");
  }

  const mimeType = String(request.mime_type || "").toLowerCase();
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (allowedTypes.indexOf(mimeType) === -1) {
    return errorResponse("รองรับเฉพาะไฟล์ JPG, PNG, WEBP และ GIF");
  }

  const base64 = String(request.base64 || "").replace(/^data:[^,]+,/, "");
  if (!base64 || base64.length > 7 * 1024 * 1024) {
    return errorResponse("ไม่พบข้อมูลรูปภาพหรือไฟล์มีขนาดใหญ่เกินไป");
  }

  let bytes;
  try {
    bytes = Utilities.base64Decode(base64);
  } catch (error) {
    return errorResponse("ข้อมูลรูปภาพไม่ถูกต้อง");
  }

  const maxBytes = 5 * 1024 * 1024;
  if (!bytes.length || bytes.length > maxBytes) {
    return errorResponse("รูปภาพต้องมีขนาดไม่เกิน 5 MB");
  }

  if (!isValidImageSignature_(bytes, mimeType)) {
    return errorResponse("ชนิดไฟล์ไม่ตรงกับเนื้อหารูปภาพ");
  }

  const originalName = String(request.file_name || "image");
  const safeBaseName = originalName
    .replace(/\\/g, "_")
    .replace(/\//g, "_")
    .replace(/[^a-zA-Z0-9ก-๙._-]/g, "_")
    .substring(0, 80) || "image";
  const extension = ({
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif"
  })[mimeType];
  const finalName = safeBaseName.replace(/\.(jpg|jpeg|png|webp|gif)$/i, "") +
    "_" + Utilities.getUuid().substring(0, 8) + extension;

  return withScriptLock(function () {
    let file = null;
    try {
      const folder = DriveApp.getFolderById(config.DRIVE_FOLDER_ID);
      const blob = Utilities.newBlob(bytes, mimeType, finalName);
      file = folder.createFile(blob);

      // รูปต้องเปิดดูได้จากหน้าเว็บสาธารณะและหน้า Admin
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      return successResponse("อัปโหลดรูปภาพไปยัง Google Drive สำเร็จ", {
        file_id: file.getId(),
        file_name: file.getName(),
        url: "https://drive.google.com/uc?export=view&id=" + file.getId(),
        drive_url: file.getUrl()
      });
    } catch (error) {
      if (file) {
        try { file.setTrashed(true); } catch (ignored) {}
      }
      return errorResponse(
        "อัปโหลดรูปไม่สำเร็จ กรุณาตรวจสอบ DRIVE_FOLDER_ID และสิทธิ์การแชร์ไฟล์: " +
        error.message
      );
    }
  });
}

function isValidImageSignature_(bytes, mimeType) {
  const u = bytes.map(function (b) { return (b + 256) % 256; });
  if (mimeType === "image/jpeg") {
    return u.length >= 3 && u[0] === 0xFF && u[1] === 0xD8 && u[2] === 0xFF;
  }
  if (mimeType === "image/png") {
    return u.length >= 8 &&
      u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4E && u[3] === 0x47 &&
      u[4] === 0x0D && u[5] === 0x0A && u[6] === 0x1A && u[7] === 0x0A;
  }
  if (mimeType === "image/gif") {
    return u.length >= 6 && String.fromCharCode.apply(null, u.slice(0, 6)).match(/^GIF8[79]a$/) !== null;
  }
  if (mimeType === "image/webp") {
    return u.length >= 12 &&
      String.fromCharCode.apply(null, u.slice(0, 4)) === "RIFF" &&
      String.fromCharCode.apply(null, u.slice(8, 12)) === "WEBP";
  }
  return false;
}
