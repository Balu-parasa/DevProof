const express = require('express');
const router = express.Router();

const PASSWORD = 'super-secret-demo-password';

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (password === PASSWORD) {
    return res.json({ ok: true, user });
  }
  return res.status(401).json({ ok: false });
});

module.exports = router;
