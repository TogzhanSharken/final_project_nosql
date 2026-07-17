const router = require('express').Router();
const ctrl = require('../controllers/stats.controller');
const { protect, restrictTo } = require('../middleware/auth');

router.get('/top-rated', ctrl.topRatedBooks);
router.get('/most-borrowed', ctrl.mostBorrowedBooks);
router.get('/genres', ctrl.genreStats);
router.get('/user-activity', protect, restrictTo('admin'), ctrl.userActivity);
router.get('/monthly', protect, restrictTo('admin'), ctrl.monthlyBorrowings);

module.exports = router;
