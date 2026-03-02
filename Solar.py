import pandas as pd
import pvlib as pv
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
class Solar:
    def __init__(self, latitude, longitude):
        self.latitude = latitude
        self.longitude = longitude

    def get_solar_data(self, date):
        # Create a location object
        location = pv.location.Location(self.latitude, self.longitude)

        # Get solar position data for the specified date
        times = pd.date_range(start=date, end=date + pd.Timedelta(days=1), freq='1min')
        solar_position = location.get_solarposition(times)

        return solar_position

# Graph of solar position
def plot_solar_position(solar_data):
    plt.figure(figsize=(10, 6))
    plt.plot(solar_data.index, solar_data['apparent_zenith'], label='Apparent Zenith', color='orange')
    plt.plot(solar_data.index, solar_data['zenith'], label='Zenith', color='blue')
    plt.xlabel('Time')
    plt.ylabel('Angle (degrees)')
    plt.title('Solar Position on June 21, 2024')
    plt.legend()
    plt.grid()
    plt.gca().xaxis.set_major_formatter(mdates.DateFormatter('%H:%M'))
    plt.xticks(rotation=45)
    plt.tight_layout()
    plt.show()
    plot_solar_position(solar_data)

if __name__ == "__main__":
    latitude = 40.7128  # Example latitude (New York City)
    longitude = -74.0060  # Example longitude (New York City)
    date = pd.Timestamp('2024-06-21')  # Example date (Summer Solstice)

    solar = Solar(latitude, longitude)
    solar_data = solar.get_solar_data(date)

    print(solar_data)
    plot_solar_position(solar_data["azimuth"][0:10])