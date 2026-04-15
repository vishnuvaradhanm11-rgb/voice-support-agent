# test_rag.py
from rag import add_document, retrieve

add_document(
    "Our return policy allows returns within 30 days with receipt. "
    "Items must be unused and in original packaging.",
    "returns_policy.txt"
)

results = retrieve("Can I return a product?")
for r in results:
    print(r["text"][:100], "—", r["distance"])