import re

with open("src/components/Orders.tsx", "r") as f:
    content = f.read()

# Make wrappers swipeable
content = content.replace(
    """<div className="md:hidden space-y-2.5">
                {activeOrders.map(renderMobileOrderCard)}
              </div>""",
    """<div className="md:hidden flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 pt-1 items-stretch" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                {activeOrders.map(renderMobileOrderCard)}
              </div>"""
)

content = content.replace(
    """<div className="md:hidden space-y-2.5">
                    {completedPaidOrders.map(renderMobileOrderCard)}
                  </div>""",
    """<div className="md:hidden flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 pt-1 items-stretch" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                    {completedPaidOrders.map(renderMobileOrderCard)}
                  </div>"""
)

content = content.replace(
    """<div className="md:hidden space-y-2.5">
                {sortedOrders.map(renderMobileOrderCard)}
              </div>""",
    """<div className="md:hidden flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 pt-1 items-stretch" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                {sortedOrders.map(renderMobileOrderCard)}
              </div>"""
)

# Modify renderMobileOrderCard styling to be swipeable card
card_class_search = r"""      <div \n        key=\{order\.id\}\n        className=\{`bg-white rounded-xl border transition-all shadow-2xs overflow-hidden \$\{\n          isHighlighted \? 'border-purple-400 ring-2 ring-purple-300' : 'border-stone-200'\n        \}`\}"""

card_class_replace = """      <div 
        key={order.id}
        className={`bg-white rounded-xl border transition-all shadow-sm overflow-hidden shrink-0 snap-center flex flex-col min-w-[280px] w-[85vw] max-w-sm ${
          isHighlighted ? 'border-purple-400 ring-2 ring-purple-300' : 'border-stone-200'
        }`}"""

content = re.sub(card_class_search, card_class_replace, content)

with open("src/components/Orders.tsx", "w") as f:
    f.write(content)
