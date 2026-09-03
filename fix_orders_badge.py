import re

with open("src/components/Orders.tsx", "r") as f:
    content = f.read()

badge_html = """
          {order.receiptEmailSent && (
            <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-100" title={`Receipt sent at ${order.receiptSentAt ? new Date(order.receiptSentAt).toLocaleDateString() : 'recently'}`}>
              <Check size={10} />
              <span>Receipt Sent</span>
            </div>
          )}
"""

table_td_start = """        {/* Status Dropdown */}
        <td className="px-3 py-3 text-sm">"""
table_td_end = """          </select>
        </td>"""

table_td_replacement = """        {/* Status Dropdown */}
        <td className="px-3 py-3 text-sm">
          <div className="flex flex-col items-start gap-1">"""

table_td_end_replacement = """          </select>
""" + badge_html + """
          </div>
        </td>"""

content = content.replace(table_td_start, table_td_replacement)
content = content.replace(table_td_end, table_td_end_replacement)


card_div_start = """            <div className="flex flex-col items-end gap-1.5">"""
card_div_replacement = card_div_start + badge_html

content = content.replace(card_div_start, card_div_replacement)


with open("src/components/Orders.tsx", "w") as f:
    f.write(content)
