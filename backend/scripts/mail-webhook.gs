function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty("MAIL_WEBHOOK_SECRET");
    if (!secret || data.secret !== secret) {
      return jsonResponse({ sent: false });
    }

    var to = String(data.to || "").trim().toLowerCase();
    var code = String(data.code || "").trim();
    var subject = String(data.subject || "").trim();
    var body = String(data.text || "").trim();
    var replyTo = String(data.replyTo || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return jsonResponse({ sent: false });
    }

    if (/^\d{6}$/.test(code)) {
      var verificationText = [
        "Your Headaway verification code is:",
        "",
        code,
        "",
        "Enter this number on the verification page. It expires in 15 minutes.",
        "If you did not ask to create an account, you can ignore this email.",
      ].join("\n");

      GmailApp.sendEmail(to, "Your Headaway verification code", verificationText, {
        name: "Headaway",
      });
      return jsonResponse({ sent: true });
    }

    if (!subject || subject.length > 180 || !body || body.length > 8000) {
      return jsonResponse({ sent: false });
    }

    var options = { name: "Headaway" };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo)) {
      options.replyTo = replyTo;
    }

    GmailApp.sendEmail(to, subject, body, options);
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
