const router = require('express').Router();
const ctrl = require('../controllers/book.controller');
const { protect, restrictTo } = require('../middleware/auth');

router.get('/', ctrl.getBooks);
router.get('/explain', ctrl.explainGenreQuery);
router.get('/:id', ctrl.getBook);

router.post('/', protect, restrictTo('admin'), ctrl.createBook);
router.patch('/:id', protect, restrictTo('admin'), ctrl.updateBook);
router.delete('/:id', protect, restrictTo('admin'), ctrl.deleteBook);

router.post('/:id/reviews', protect, ctrl.addReview);
router.patch('/:id/reviews/:reviewId', protect, ctrl.updateReview);
router.delete('/:id/reviews/:reviewId', protect, ctrl.deleteReview);

module.exports = router;
