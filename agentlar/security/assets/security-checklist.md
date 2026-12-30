# Security
- [ ] Secrets not in code or git history
- [ ] Input validated; queries parameterised
- [ ] Output escaped (XSS)
- [ ] Authorisation checked per record
- [ ] Passwords hashed with a slow algorithm; login rate limited
- [ ] File paths cannot escape their folder
- [ ] Dependencies audited (`npm audit` / `pip-audit`)
- [ ] Errors do not leak internals
- [ ] HTTPS, secure cookies
