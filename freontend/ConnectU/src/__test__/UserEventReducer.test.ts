import {
    userEvent,
    userEventReducer
} from "@/reducers/UserEventReducer";
import {EventStore} from "@/insterface/eventInterface";

// The app starts with no events (they come from the backend), so the tests bring their own
const sampleState: EventStore = {
    ...userEvent,
    events: [{
        eventId: 101, title: "Sample event", description: "", category: "Arts",
        eventDate: "2026-12-01", startTime: "10:00", endTime: "11:00", format: "in_person",
        location: "TBA", capacity: 0, spotsLeft: 0,
        isSaved: false, isRsvpd: false, isRecommended: false,
    }],
};


describe("UserEventReducer - Save Event", () => {

    /*
     * TEST 1
     *
     * Scenario:
     * User is on Discover and selects an event.
     * User clicks the heart/save button.
     *
     * Expected:
     * The selected event should now have isSaved = true.
     */
    test("should save an event when the user clicks save", () => {

        // ARRANGE
        const eventId = 101;

        // ACT
        const updatedState = userEventReducer(
            sampleState,
            {
                type: "SAVED",
                payload: {
                    eventId: eventId
                }
            }
        );

        // ASSERT
        const savedEvent = updatedState.events.find(
            event => event.eventId === eventId
        );

        expect(savedEvent).toBeDefined();
        expect(savedEvent?.isSaved).toBe(true);
    });


    /*
     * TEST 2
     *
     * Scenario:
     * User saved an event from Discover.
     * Saved screen filters the event state for saved events.
     *
     * Expected:
     * The saved event should exist in the collection
     * of events displayed by Saved.
     */
    test("should make the saved event available to the Saved event list", () => {

        // ARRANGE
        const eventId = 101;

        // ACT
        const updatedState = userEventReducer(
            sampleState,
            {
                type: "SAVED",
                payload: {
                    eventId: eventId
                }
            }
        );

        // Simulates what the Saved screen would do
        const savedEvents = updatedState.events.filter(
            event => event.isSaved
        );

        // ASSERT
        const eventExistsInSaved = savedEvents.some(
            event => event.eventId === eventId
        );

        expect(eventExistsInSaved).toBe(true);
    });

});