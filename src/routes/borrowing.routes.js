const router = require('express').Router();
const ctrl = require('../controllers/borrowing.controller');
const { protect, restrictTo } = require('../middleware/auth');

router.use(protect); // everything below requires authentication

router.post('/', ctrl.borrowBook);
router.get('/my', ctrl.myBorrowings);
router.patch('/mark-overdue', restrictTo('admin'), ctrl.markOverdue);
router.delete('/cleanup', restrictTo('admin'), ctrl.cleanupReturned);
router.get('/', restrictTo('admin'), ctrl.allBorrowings);
router.patch('/:id/return', ctrl.returnBook);

module.exports = router;
