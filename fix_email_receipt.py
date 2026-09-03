import re

with open("src/store.tsx", "r") as f:
    content = f.read()

# 1. Add isReceipt handling in sendCustomerEmail
is_receipt_logic = """
    const isReceipt = customOptions?.isReceipt;

    let defaultSubject = `🧶 Update on your handcrafted ${recipeName}: We've started crocheting!`;
"""
content = content.replace("    let defaultSubject = `🧶 Update on your handcrafted ${recipeName}: We've started crocheting!`;", is_receipt_logic)

receipt_block = """
    if (isReceipt) {
      defaultSubject = `🧾 Receipt for your Handcrafted ${recipeName}`;
      defaultBody = `Thank you for your payment!\n\nYour order for the ${recipeName} is now fully paid and complete.\n\nOrder ID: ${order.id}\nCustomer: ${order.customerName}\nAmount Paid: $${order.customPrice || recipe?.price || 0}\n\nWe appreciate your business!`;
    } else if (isReservation) {
"""
content = content.replace("    if (isReservation) {", receipt_block)

# 2. Modify the API call to include bcc if it's a receipt
fetch_block_old = "body: JSON.stringify({ to: customerEmail, subject, body, html })"
fetch_block_new = """body: JSON.stringify({ 
          to: customerEmail, 
          bcc: isReceipt && ownerNotificationEmails.length > 0 ? ownerNotificationEmails.join(',') : undefined,
          subject, 
          body, 
          html 
        })"""
content = content.replace(fetch_block_old, fetch_block_new)

# 3. Hook into updateOrderStatus to send the receipt when changed to 'Paid & Complete'
status_hook_old = """
      if (status === 'Completed' && autoSendCrochetEmail && updated.customerContact && updated.customerContact.includes('@')) {
        sendCustomerEmail(id, { isCompleted: true });
      }
    }
  };
"""

status_hook_new = """
      if (status === 'Completed' && autoSendCrochetEmail && updated.customerContact && updated.customerContact.includes('@')) {
        sendCustomerEmail(id, { isCompleted: true });
      }
      
      if (status === 'Paid & Complete' && updated.customerContact && updated.customerContact.includes('@')) {
        sendCustomerEmail(id, { isReceipt: true }).then(res => {
          if (res.success) {
            updateOrder(id, { receiptEmailSent: true, receiptSentAt: new Date().toISOString() });
          }
        });
      }
    }
  };
"""
content = content.replace(status_hook_old, status_hook_new)

with open("src/store.tsx", "w") as f:
    f.write(content)
