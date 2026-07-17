const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');

router.post('/register', ctrl.register);
router.post('/login', ctrl.login);
router.get('/me', protect, ctrl.me);
router.patch('/me', protect, ctrl.updateMe);
router.post('/favorites/:bookId', protect, ctrl.addFavorite);
router.delete('/favorites/:bookId', protect, ctrl.removeFavorite);

module.exports = router;
