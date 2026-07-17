const router = require('express').Router();
const ctrl = require('../controllers/author.controller');
const { protect, restrictTo } = require('../middleware/auth');

router.get('/', ctrl.getAuthors);
router.get('/:id', ctrl.getAuthor);

router.post('/', protect, restrictTo('admin'), ctrl.createAuthor);
router.patch('/:id', protect, restrictTo('admin'), ctrl.updateAuthor);
router.delete('/:id', protect, restrictTo('admin'), ctrl.deleteAuthor);

module.exports = router;
