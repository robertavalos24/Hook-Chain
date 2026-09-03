with open("src/types.ts", "r") as f:
    content = f.read()
content = content.replace("  trackingNumber?: string;", "  trackingNumber?: string;\n  receiptEmailSent?: boolean;\n  receiptSentAt?: string;")
with open("src/types.ts", "w") as f:
    f.write(content)
