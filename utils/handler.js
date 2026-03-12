/*
  WHY asyncHandler?

  Without it, every async controller looks like this:
    export const login = async (req, res) => {
      try { ... } catch (err) { res.status(500).json(...) }
    }

  With it, controllers are clean and errors automatically
  flow to your global error middleware via next(err):
    export const login = asyncHandler(async (req, res) => {
      // just write logic, no try/catch
    })

  This is the same pattern used by Express 5 internally
  and libraries like express-async-errors.
*/

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default asyncHandler;