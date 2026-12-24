function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty("MAIL_WEBHOOK_SECRET");
    if (!secret || data.secret !== secret) {
      return jsonResponse({ sent: false });
    }

    var to = String(data.to || "").trim().toLowerCase();
    var code = String(data.code || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !/^\d{6}$/.test(code)) {
      return jsonResponse({ sent: false });
    }

    var text = [
      "Your Headaway verification code is:",
      "",
      code,
      "",
      "Enter this number on the verification page. It expires in 15 minutes.",
      "If you did not ask to create an account, you can ignore this email.",
    ].join("\n");

    GmailApp.sendEmail(to, "Your Headaway verification code", text, {
      name: "Headaway",
    });

    return jsonResponse({ sent: true });
  } catch (error) {
    return jsonResponse({ sent: false });
  }
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
