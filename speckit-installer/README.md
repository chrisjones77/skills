# Spec Kit installer qualification

Q-02 upstream extraction; not a release or downstream adoption. Reference profile Ubuntu 24.04 x86_64, CPython 3.12.12, Spec Kit commit `34a0d388eac671d656eb05b125ad3ed6056168ed` (v1.3.0). Lock copied from HONEYGRIT PR #10; prior replay run 50493203719, lock SHA-256 `b569d9a5a34a80aef405b8b15d53459576763acd58ed19594ceb79b42697ab99`, deterministic wheel SHA-256 `8a8be831777e3e02f16cfb5b676033d23b19f19a65eb4d2d61a592379405470b`. These are reference observations, not upstream qualification results.

Separate retrieval from no-index build and install. Require hashed wheel-only dependencies, exact source commit, deterministic epoch, two clean builds, pip check, specify version/init and corruption rejection. Qualify native extension registration separately. Pin bootstrap tools and record runner provenance before acceptance. No live provider, downstream adoption, deployment or execution authorization. Existing Spec Kit–4H package remains unchanged.
