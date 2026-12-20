import { useEffect, useState } from 'react';
import { useCustomerAuth } from '../context/useCustomerAuth';
import { fetchMyProfile, type SavedTraveller } from '../services/api/myProfile';

/**
 * For a signed-in customer: the family and friends they saved under My Account > Travellers, so a group
 * booking can add them with a tap. Empty for visitors, or if the list can't be loaded (the form then
 * simply works as before).
 */
export function useSavedFriends(): SavedTraveller[] {
  const { user } = useCustomerAuth();
  const userId = user?.id;
  const [friends, setFriends] = useState<SavedTraveller[]>([]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchMyProfile()
      .then((p) => { if (active) setFriends((p.data.travellers ?? []).filter((t) => t.full_name.trim())); })
      .catch(() => { /* no list: the form works without it */ });
    return () => { active = false; };
  }, [userId]);

  return userId ? friends : [];
}
