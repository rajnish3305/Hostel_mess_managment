import { Hostel, Mess } from '../models/index.js';
import { ApiError } from './ApiError.js';

/**
 * Ensures the referenced hostel exists (optionally active) and, if messId is
 * supplied, ensures the mess exists and belongs to that exact hostel.
 */
export const verifyHostelAndMessPair = async (
  hostelId,
  messId = null,
  { requireActive = true } = {}
) => {
  const hostel = await Hostel.findById(hostelId);
  if (!hostel) {
    throw new ApiError(404, 'Hostel not found');
  }
  if (requireActive && !hostel.isActive) {
    throw new ApiError(400, `Hostel "${hostel.name}" is currently inactive`);
  }

  let mess = null;
  if (messId) {
    mess = await Mess.findById(messId);
    if (!mess) {
      throw new ApiError(404, 'Mess not found');
    }
    if (String(mess.hostelId) !== String(hostel._id)) {
      throw new ApiError(
        400,
        `Mess "${mess.name}" does not belong to hostel "${hostel.name}"`
      );
    }
    if (requireActive && !mess.isActive) {
      throw new ApiError(400, `Mess "${mess.name}" is currently inactive`);
    }
  }

  return { hostel, mess };
};
