# {{ name }}

Made from the `manual-lite` template of Loom (version 0.1.0). Factory id: {{ id }}. Owner: {{ owner }}.

This is the manual procedure as files. Next steps, from `factories/README.md` in the Loom repository:

1. Rewrite `context/product-context.md` for your product.
2. Adjust the stations and work centers in `factory.yaml`.
3. Work through the three commissioning checks (installation, operational, performance) with `lifecycle.state: Commissioning`.
4. Run a pilot batch of 2 to 3 low-risk orders and record yield and cost per accepted outcome.
5. Only then move to In production.

Check the files at any time with `loom validate .` from this folder.
